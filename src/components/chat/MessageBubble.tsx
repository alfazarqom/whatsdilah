import { AlertTriangle, SmilePlus } from 'lucide-react';
import { useState } from 'react';
import { getMessageEffectiveTimestamp } from '@/src/lib/utils';
import type { UIMessage } from '@/src/types/message.types';
import { AudioMessage } from '../messages/AudioMessage';
import { ContactMessage } from '../messages/ContactMessage';
import { DocumentMessage } from '../messages/DocumentMessage';
import { ImageMessage } from '../messages/ImageMessage';
import { InteractiveMessage } from '../messages/InteractiveMessage';
import { LocationMessage } from '../messages/LocationMessage';
import { MessageStatus } from '../messages/MessageStatus';
import { MessageTimestamp } from '../messages/MessageTimestamp';
import { ReactionMessage } from '../messages/ReactionMessage';
import { StickerMessage } from '../messages/StickerMessage';
import { TemplateMessage } from '../messages/TemplateMessage';
import { TextMessage } from '../messages/TextMessage';
import { VideoMessage } from '../messages/VideoMessage';

interface MessageBubbleProps {
  message: UIMessage;
  contactName?: string;
  onReact?: (targetWamid: string, emoji: string) => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🙏', '✅'];

export function MessageBubble({ message, contactName, onReact }: MessageBubbleProps) {
  const [showReactBar, setShowReactBar] = useState(false);
  const isOutbound = message.direction === 'outbound';
  const effectiveTs = getMessageEffectiveTimestamp(message);
  const isSticker = message.message_type === 'sticker';

  const renderContent = () => {
    switch (message.message_type) {
      case 'text':
        return <TextMessage body={message.body} />;
      case 'image':
        return (
          <ImageMessage
            mediaId={message.media_id}
            caption={message.caption}
            fileName={message.file_name}
          />
        );
      case 'video':
        return (
          <VideoMessage
            mediaId={message.media_id}
            caption={message.caption}
            fileName={message.file_name}
          />
        );
      case 'audio':
        return <AudioMessage mediaId={message.media_id} fileName={message.file_name} />;
      case 'document':
        return (
          <DocumentMessage
            mediaId={message.media_id}
            fileName={message.file_name}
            mimeType={message.mime_type}
            mediaSize={message.media_size}
            caption={message.caption}
          />
        );
      case 'sticker':
        return <StickerMessage mediaId={message.media_id} />;
      case 'location':
        return <LocationMessage body={message.body} rawMessage={message.raw_message} />;
      case 'contacts':
        return <ContactMessage body={message.body} rawMessage={message.raw_message} />;
      case 'reaction':
        return (
          <ReactionMessage
            body={message.body}
            contextMessageId={message.context_message_id}
            rawMessage={message.raw_message}
          />
        );
      case 'template':
        return <TemplateMessage body={message.body} rawMessage={message.raw_message} />;
      case 'interactive':
        return (
          <InteractiveMessage
            interactiveData={message.interactive_data}
            body={message.body}
          />
        );
      default:
        return (
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[var(--wa-text-secondary)]">
              Tipe: {message.message_type}
            </span>
            <TextMessage body={message.body} />
          </div>
        );
    }
  };

  return (
    <div
      className={`group flex flex-col mb-1.5 ${
        isOutbound ? 'items-end' : 'items-start'
      }`}
    >
      <div className="relative flex items-end gap-1.5 max-w-[85%] sm:max-w-[72%] lg:max-w-[64%]">
        {isOutbound && message.wamid && onReact && (
          <button
            type="button"
            onClick={() => setShowReactBar((v) => !v)}
            aria-label="Beri reaksi pesan"
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity h-7 w-7 rounded-full bg-[var(--wa-panel)] border border-[var(--wa-border)] text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)] flex items-center justify-center shrink-0 mb-1 cursor-pointer"
          >
            <SmilePlus className="h-3.5 w-3.5" />
          </button>
        )}

        <div
          className={`relative rounded-xl px-3 py-2 shadow-xs ${
            isSticker
              ? 'bg-transparent shadow-none px-1 py-1'
              : isOutbound
                ? 'bg-[var(--wa-chat-outgoing)] rounded-tr-xs'
                : 'bg-[var(--wa-chat-incoming)] rounded-tl-xs border border-[var(--wa-border)]/50'
          }`}
        >
          {!isOutbound && contactName && !isSticker && (
            <p className="text-[11.5px] font-semibold text-[var(--wa-green)] mb-0.5 truncate">
              {contactName}
            </p>
          )}

          {message.context_message_id && message.message_type !== 'reaction' && (
            <div className="mb-1.5 px-2.5 py-1 rounded-md bg-black/[0.04] dark:bg-white/[0.06] border border-[var(--wa-border)]/60 text-[11px] text-[var(--wa-text-secondary)] truncate">
              Membalas pesan · {message.context_message_id.slice(0, 14)}…
            </div>
          )}

          {renderContent()}

          {message.status === 'failed' && (
            <div className="mt-1.5 flex items-start gap-1.5 rounded-md bg-red-500/10 px-2 py-1 text-[11.5px] text-red-700 dark:text-red-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                {message.error_message || 'Pengiriman gagal'}
                {message.error_code ? ` (Kode ${message.error_code})` : ''}
              </span>
            </div>
          )}

          <div
            className={`mt-1 flex items-center justify-end gap-1 ${
              isSticker
                ? 'bg-[var(--wa-panel)]/90 px-2 py-0.5 rounded-md border border-[var(--wa-border)]/60 w-fit ml-auto'
                : ''
            }`}
          >
            <MessageTimestamp timestamp={effectiveTs} />
            <MessageStatus direction={message.direction} status={message.status} />
          </div>
        </div>

        {!isOutbound && message.wamid && onReact && (
          <button
            type="button"
            onClick={() => setShowReactBar((v) => !v)}
            aria-label="Beri reaksi pesan"
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity h-7 w-7 rounded-full bg-[var(--wa-panel)] border border-[var(--wa-border)] text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)] flex items-center justify-center shrink-0 mb-1 cursor-pointer"
          >
            <SmilePlus className="h-3.5 w-3.5" />
          </button>
        )}

        {showReactBar && message.wamid && onReact && (
          <div
            className={`absolute -top-10 z-20 flex items-center gap-1 rounded-full bg-[var(--wa-panel)] border border-[var(--wa-border)] px-2 py-1 shadow-md ${
              isOutbound ? 'right-0' : 'left-0'
            }`}
          >
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onReact(message.wamid!, emoji);
                  setShowReactBar(false);
                }}
                className="h-7 w-7 rounded-full hover:bg-[var(--wa-hover)] flex items-center justify-center text-base cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
