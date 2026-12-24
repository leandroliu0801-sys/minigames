import type { ChatMessage } from '@boardgame/shared';
import { ChatInput, ChatMessages } from './Chat';
import { pt } from './i18n';
import { Sheet } from './ui';

export function ChatSheet({
  messages,
  selfId,
  onSend,
  onClose,
}: {
  messages: ChatMessage[];
  selfId: string;
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title={pt('room.chatTitle')} icon="chat" onClose={onClose}>
      <div className="chat-panel" style={{ margin: '8px 0 0', minHeight: 200, maxHeight: 300, flex: 'none' }}>
        <ChatMessages messages={messages} selfId={selfId} />
        <ChatInput onSend={onSend} />
      </div>
    </Sheet>
  );
}
