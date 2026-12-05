import { Loader2, MessageSquare, Phone, Search, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/src/components/layout/AppShell';
import { useConversations } from '@/src/hooks/useConversations';
import { useDebounce } from '@/src/hooks/useDebounce';
import {
  formatConversationListTime,
  formatWaPhoneDisplay,
  getAvatarTone,
  getInitials,
} from '@/src/lib/utils';

export function ContactsPage() {
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 250);
  const navigate = useNavigate();

  const { conversations, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useConversations(debounced, 'all');

  return (
    <AppShell hideSidebarOnMobile>
      <div className="flex flex-col h-full min-h-0 bg-[var(--wa-panel)]">
        <header className="h-14 shrink-0 px-4 bg-[var(--wa-primary)] lg:bg-[var(--wa-panel-muted)] text-white lg:text-[var(--wa-text-primary)] border-b border-[var(--wa-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-white lg:text-[var(--wa-green)]" />
            <h1 className="text-base font-semibold">Kontak</h1>
          </div>
          <span className="text-xs opacity-85 tabular-nums">
            {conversations.length} kontak
          </span>
        </header>

        <div className="p-3 sm:px-6 border-b border-[var(--wa-border)] bg-[var(--wa-panel)]">
          <div className="relative max-w-xl">
            <Search className="h-4 w-4 text-[var(--wa-text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor telepon..."
              className="w-full h-10 pl-9 pr-4 rounded-lg bg-[var(--wa-panel-muted)] text-sm text-[var(--wa-text-primary)] placeholder:text-[var(--wa-text-secondary)] focus:outline-2 focus:outline-[var(--wa-green)]"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto wa-scroll">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 gap-2 text-xs text-[var(--wa-text-secondary)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--wa-green)]" />
              <span>Memuat kontak...</span>
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--wa-text-secondary)]">
              Tidak ada kontak yang sesuai.
            </div>
          ) : (
            <div className="divide-y divide-[var(--wa-border)]/70">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--wa-hover)] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-11 w-11 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${getAvatarTone(c.wa_id)}`}
                    >
                      {getInitials(c.title)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--wa-text-primary)] truncate">
                        {c.title}
                      </p>
                      <p className="text-xs text-[var(--wa-text-secondary)] flex items-center gap-1.5 mt-0.5 truncate">
                        <Phone className="h-3 w-3 shrink-0" />
                        <span className="font-mono-tabular">
                          {formatWaPhoneDisplay(c.wa_id)}
                        </span>
                        {c.last_message_at && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatConversationListTime(c.last_message_at)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/chats/${c.id}`)}
                    className="min-h-[40px] px-3.5 rounded-lg bg-[var(--wa-green)]/12 text-[var(--wa-green)] hover:bg-[var(--wa-green)]/20 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Buka Chat
                  </button>
                </div>
              ))}
            </div>
          )}

          {hasNextPage && (
            <div className="p-4 flex justify-center">
              <button
                type="button"
                onClick={() => void fetchNextPage()}
                disabled={isFetchingNextPage}
                className="px-4 py-2 rounded-lg bg-[var(--wa-panel-muted)] text-xs font-medium cursor-pointer"
              >
                Muat lebih banyak
              </button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
