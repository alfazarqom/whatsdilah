import { Loader2, MessageSquarePlus, RefreshCw, Search, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConversations } from '@/src/hooks/useConversations';
import { useDebounce } from '@/src/hooks/useDebounce';
import { normalizeAppError } from '@/src/lib/errors';
import { isValidInternationalWaPhone, normalizeWaPhone } from '@/src/lib/utils';
import { sendTextMessage } from '@/src/services/message.service';
import type { ConversationFilter } from '@/src/types/conversation.types';
import { useQueryClient } from '@tanstack/react-query';
import { ConversationItem } from './ConversationItem';

interface ConversationListProps {
  activeConversationId?: string;
}

export function ConversationList({ activeConversationId }: ConversationListProps) {
  const [searchInput, setSearchInput] = useState('');
  const [filter, setFilter] = useState<ConversationFilter>('all');
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const [newText, setNewText] = useState('');
  const [sendingNew, setSendingNew] = useState(false);
  const [newChatError, setNewChatError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchInput, 250);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    conversations,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useConversations(debouncedSearch, filter);

  const handleStartNewChat = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewChatError(null);
    const normalized = normalizeWaPhone(newPhone);
    if (!isValidInternationalWaPhone(normalized)) {
      setNewChatError('Masukkan nomor WhatsApp internasional 8–15 digit (contoh: 6281234567890).');
      return;
    }
    if (!newText.trim()) {
      setNewChatError('Pesan pembuka wajib diisi.');
      return;
    }
    setSendingNew(true);
    try {
      await sendTextMessage(normalized, newText.trim());
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setNewChatOpen(false);
      setNewPhone('');
      setNewText('');
      // Check if conversation is now available
      const cached = queryClient.getQueriesData<{
        pages: Array<{ items: Array<{ id: string; wa_id: string }> }>;
      }>({ queryKey: ['conversations'] });
      for (const [, data] of cached) {
        const match = data?.pages
          ?.flatMap((p) => p.items)
          .find((c) => c.wa_id === normalized);
        if (match) {
          navigate(`/chats/${match.id}`);
          break;
        }
      }
    } catch (err) {
      setNewChatError(normalizeAppError(err).userMessage);
    } finally {
      setSendingNew(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--wa-panel)]">
      {/* Search + Action Bar */}
      <div className="px-3 pt-2.5 pb-2 space-y-2 border-b border-[var(--wa-border)]">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[var(--wa-text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama atau nomor WA"
              aria-label="Cari percakapan"
              className="w-full h-10 pl-9 pr-8 rounded-lg bg-[var(--wa-panel-muted)] text-sm text-[var(--wa-text-primary)] placeholder:text-[var(--wa-text-secondary)] focus:outline-2 focus:outline-[var(--wa-green)]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full flex items-center justify-center text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setNewChatOpen(true)}
            title="Kirim pesan ke nomor baru"
            aria-label="Pesan baru"
            className="h-10 w-10 rounded-lg bg-[var(--wa-green)] text-white flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Filter Control */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--wa-panel-muted)]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'all'
                ? 'bg-[var(--wa-panel)] text-[var(--wa-text-primary)] shadow-xs'
                : 'text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)]'
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'unread'
                ? 'bg-[var(--wa-panel)] text-[var(--wa-text-primary)] shadow-xs'
                : 'text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)]'
            }`}
          >
            Belum dibaca
          </button>
        </div>
      </div>

      {/* Scrollable List */}
      <div className="flex-1 min-h-0 overflow-y-auto wa-scroll">
        {isLoading && (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 animate-pulse">
                <div className="h-12 w-12 rounded-full bg-[var(--wa-panel-muted)] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/2 rounded bg-[var(--wa-panel-muted)]" />
                  <div className="h-3 w-3/4 rounded bg-[var(--wa-panel-muted)]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLoading && isError && (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm text-red-600 dark:text-red-400">
              {error instanceof Error ? error.message : 'Gagal memuat daftar percakapan.'}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--wa-green)] text-white text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat ulang
            </button>
          </div>
        )}

        {!isLoading && !isError && conversations.length === 0 && (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-[var(--wa-text-primary)]">
              {filter === 'unread'
                ? 'Tidak ada pesan belum dibaca'
                : debouncedSearch
                  ? 'Percakapan tidak ditemukan'
                  : 'Belum ada percakapan'}
            </p>
            <p className="text-xs text-[var(--wa-text-secondary)]">
              {debouncedSearch
                ? 'Coba kata kunci nama atau nomor WhatsApp lain.'
                : 'Percakapan baru dari webhook Meta atau pesan keluar akan muncul di sini.'}
            </p>
          </div>
        )}

        {!isLoading &&
          !isError &&
          conversations.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              isActive={conv.id === activeConversationId}
            />
          ))}

        {hasNextPage && (
          <div className="p-3 flex justify-center">
            <button
              type="button"
              onClick={() => void fetchNextPage()}
              disabled={isFetchingNextPage}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[var(--wa-panel-muted)] text-[var(--wa-text-primary)] hover:bg-[var(--wa-hover)] disabled:opacity-50 cursor-pointer"
            >
              {isFetchingNextPage && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Muat lebih banyak
            </button>
          </div>
        )}
      </div>

      {/* Start New Chat Modal */}
      {newChatOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => !sendingNew && setNewChatOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--wa-text-primary)]">
                Kirim Pesan Baru
              </h2>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                disabled={sendingNew}
                aria-label="Tutup dialog"
                className="h-9 w-9 rounded-lg flex items-center justify-center text-[var(--wa-text-secondary)] hover:bg-[var(--wa-hover)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleStartNewChat(e)} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Nomor WhatsApp (Format Internasional)
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="6281234567890"
                  required
                  className="w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular text-[var(--wa-text-primary)] focus:outline-2 focus:outline-[var(--wa-green)]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--wa-text-secondary)]">
                  Pesan Pembuka
                </label>
                <textarea
                  rows={3}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Halo, ada yang bisa kami bantu?"
                  required
                  className="w-full p-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm text-[var(--wa-text-primary)] focus:outline-2 focus:outline-[var(--wa-green)] resize-none"
                />
              </div>

              {newChatError && (
                <p className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 rounded-lg px-3 py-2">
                  {newChatError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNewChatOpen(false)}
                  disabled={sendingNew}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--wa-text-secondary)] hover:bg-[var(--wa-hover)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sendingNew}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--wa-green)] text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {sendingNew && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Kirim Pesan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
