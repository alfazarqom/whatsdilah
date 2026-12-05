import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, FileText, Image as ImageIcon, Link2, Phone, X } from 'lucide-react';
import { useState } from 'react';
import {
  formatConversationListTime,
  formatWaPhoneDisplay,
  getAvatarTone,
  getInitials,
} from '@/src/lib/utils';
import { downloadMediaToDisk, fetchMediaMessagesPage } from '@/src/services/media.service';
import type { ConversationViewModel } from '@/src/types/conversation.types';
import type { UIMessage } from '@/src/types/message.types';

interface ContactDetailPanelProps {
  conversation: ConversationViewModel;
  messages: UIMessage[];
  onClose?: () => void;
}

type DetailTab = 'media' | 'files' | 'links';

const URL_EXTRACT_REGEX = /https?:\/\/[^\s<>"']+/g;

export function ContactDetailPanel({
  conversation,
  messages,
  onClose,
}: ContactDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('media');

  const { data: mediaData } = useQuery({
    queryKey: ['conversation-media', conversation.id],
    queryFn: () => fetchMediaMessagesPage({ page: 0, pageSize: 30, conversationId: conversation.id }),
    staleTime: 30_000,
  });

  const allMedia = mediaData?.items ?? [];
  const visualMedia = allMedia.filter((m) =>
    ['image', 'video', 'sticker'].includes(m.message_type)
  );
  const docMedia = allMedia.filter((m) =>
    ['document', 'audio'].includes(m.message_type)
  );

  const links = Array.from(
    new Set(
      messages.flatMap((m) => {
        const text = `${m.body || ''} ${m.caption || ''}`;
        return text.match(URL_EXTRACT_REGEX) ?? [];
      })
    )
  );

  const initials = getInitials(conversation.title);
  const tone = getAvatarTone(conversation.wa_id);

  return (
    <aside className="flex flex-col h-full min-h-0 bg-[var(--wa-panel)] border-l border-[var(--wa-border)]">
      <div className="h-14 shrink-0 px-4 border-b border-[var(--wa-border)] flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[var(--wa-text-primary)]">Info Kontak</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail kontak"
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[var(--wa-text-secondary)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto wa-scroll">
        <div className="p-5 flex flex-col items-center text-center border-b border-[var(--wa-border)]">
          <div
            className={`h-20 w-20 rounded-full flex items-center justify-center text-xl font-bold select-none ${tone}`}
          >
            {initials}
          </div>
          <p className="mt-3 text-base font-semibold text-[var(--wa-text-primary)] break-words">
            {conversation.title}
          </p>
          <p className="mt-1 text-xs font-mono-tabular text-[var(--wa-text-secondary)] flex items-center gap-1">
            <Phone className="h-3 w-3" />
            {formatWaPhoneDisplay(conversation.wa_id)}
          </p>
          {conversation.last_message_at && (
            <p className="mt-2 text-[11px] text-[var(--wa-text-secondary)]">
              Interaksi terakhir · {formatConversationListTime(conversation.last_message_at)}
            </p>
          )}
        </div>

        {/* Media / Files / Links Tabs */}
        <div className="px-3 pt-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--wa-panel-muted)]">
            {(
              [
                { id: 'media', label: 'Media' },
                { id: 'files', label: 'Dokumen' },
                { id: 'links', label: 'Tautan' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[var(--wa-panel)] text-[var(--wa-text-primary)] shadow-xs'
                    : 'text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 space-y-2">
          {activeTab === 'media' &&
            (visualMedia.length === 0 ? (
              <p className="text-xs text-[var(--wa-text-secondary)] text-center py-6">
                Belum ada foto atau video.
              </p>
            ) : (
              visualMedia.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)]/60"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ImageIcon className="h-4 w-4 text-[var(--wa-green)] shrink-0" />
                    <span className="text-xs text-[var(--wa-text-primary)] truncate">
                      {m.file_name || m.caption || `${m.message_type} (${m.id.slice(0, 6)})`}
                    </span>
                  </div>
                  {m.media_id && (
                    <button
                      type="button"
                      onClick={() => void downloadMediaToDisk(m.media_id!, m.file_name)}
                      aria-label="Unduh media"
                      className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--wa-green)] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            ))}

          {activeTab === 'files' &&
            (docMedia.length === 0 ? (
              <p className="text-xs text-[var(--wa-text-secondary)] text-center py-6">
                Belum ada dokumen atau audio.
              </p>
            ) : (
              docMedia.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)]/60"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-[var(--wa-green)] shrink-0" />
                    <span className="text-xs text-[var(--wa-text-primary)] truncate">
                      {m.file_name || `${m.message_type} (${m.id.slice(0, 6)})`}
                    </span>
                  </div>
                  {m.media_id && (
                    <button
                      type="button"
                      onClick={() => void downloadMediaToDisk(m.media_id!, m.file_name)}
                      aria-label="Unduh dokumen"
                      className="h-8 w-8 rounded-md flex items-center justify-center text-[var(--wa-green)] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))
            ))}

          {activeTab === 'links' &&
            (links.length === 0 ? (
              <p className="text-xs text-[var(--wa-text-secondary)] text-center py-6">
                Belum ada tautan yang dibagikan.
              </p>
            ) : (
              links.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)]/60 text-xs text-[var(--wa-green)] hover:underline"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Link2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{url}</span>
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              ))
            ))}
        </div>
      </div>
    </aside>
  );
}
