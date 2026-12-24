import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@boardgame/shared';
import { formatSystemMessage, pt } from './i18n';

export function ChatMessages({ messages, selfId }: { messages: ChatMessage[]; selfId: string }) {
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);
  return (
    <div className="chat-list" ref={listRef}>
      {messages.length === 0 && <div className="chat-empty">{pt('room.chatPlaceholder')}</div>}
      {messages.map((m) => {
        if (m.kind === 'system') {
          return (
            <div className="chat-sys" key={m.id}>
              {formatSystemMessage(m)}
            </div>
          );
        }
        const mine = m.senderId === selfId;
        return (
          <div className={`chat-msg ${mine ? 'mine' : ''}`} key={m.id}>
            {!mine && <span className="chat-name">{m.senderName ?? ''}</span>}
            <span className="chat-bubble">{m.content}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ChatInput({ onSend }: { onSend: (text: string) => void }) {
  const [text, setText] = useState('');
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    onSend(t.slice(0, 60));
    setText('');
  };
  return (
    <div className="chat-input-row">
      <input
        value={text}
        maxLength={60}
        placeholder={pt('room.chatPlaceholder')}
        autoComplete="off"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
        }}
      />
      <button type="button" className="p-btn-primary xs" onClick={submit}>
        {pt('room.send')}
      </button>
    </div>
  );
}
