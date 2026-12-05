import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Sticker,
} from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/src/components/layout/AppShell';
import { useMediaUrl } from '@/src/hooks/useMediaUrl';
import { formatBytes, formatConversationListTime } from '@/src/lib/utils';
import { downloadMediaToDisk, fetchMediaMessagesPage } from '@/src/services/media.service';
import type { AfdilaMessageRow } from '@/src/types/database.types';

type MediaFilter = 'all' | 'image' | 'video' | 'audio' | 'document';

function MediaGalleryCard({ item }: { item: AfdilaMessageRow }) {
  const isImage = item.message_type === 'image' || item.message_type === 'sticker';
  const { url, loading } = useMediaUrl(item.media_id, isImage);

  const renderIcon = () => {
    switch (item.message_type) {
      case 'video':
        return <Film className="h-7 w-7 text-[var(--wa-green)]" />;
      case 'audio':
        return <Mic className="h-7 w-7 text-[var(--wa-green)]" />;
      case 'sticker':
        return <Sticker className="h-7 w-7 text-[var(--wa-green)]" />;
      default:
        return <FileText className="h-7 w-7 text-[var(--wa-green)]" />;
    }
  };

  return (
    <div className="rounded-xl bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] overflow-hidden flex flex-col">
      <div className="h-40 bg-black/5 dark:bg-white/5 flex items-center justify-center relative overflow-hidden">
        {isImage && loading && (
          <Loader2 className="h-5 w-5 animate-spin text-[var(--wa-green)]" />
        )}
        {isImage && url && (
          <img
            src={url}
            alt={item.caption || item.file_name || 'Media WhatsApp'}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}
        {(!isImage || (!loading && !url)) && renderIcon()}
      </div>

      <div className="p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--wa-text-primary)] truncate">
            {item.file_name || item.caption || `${item.message_type.toUpperCase()}`}
          </p>
          <p className="text-[11px] text-[var(--wa-text-secondary)] truncate tabular-nums">
            {[
              item.message_type,
              item.media_size ? formatBytes(item.media_size) : null,
              formatConversationListTime(item.created_at),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        {item.media_id && (
          <button
            type="button"
            onClick={() => void downloadMediaToDisk(item.media_id!, item.file_name)}
            aria-label="Unduh media"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[var(--wa-green)] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function MediaPage() {
  const [filter, setFilter] = useState<MediaFilter>('all');

  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['media-gallery', filter],
    queryFn: ({ pageParam }) =>
      fetchMediaMessagesPage({
        page: pageParam,
        pageSize: 24,
        mediaType: filter,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    staleTime: 30_000,
  });

  const items = data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <AppShell hideSidebarOnMobile>
      <div className="flex flex-col h-full min-h-0 bg-[var(--wa-panel)]">
        <header className="h-14 shrink-0 px-4 bg-[var(--wa-primary)] lg:bg-[var(--wa-panel-muted)] text-white lg:text-[var(--wa-text-primary)] border-b border-[var(--wa-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="h-5 w-5 text-white lg:text-[var(--wa-green)]" />
            <h1 className="text-base font-semibold">Galeri Media</h1>
          </div>
          <span className="text-xs opacity-85 tabular-nums">{items.length} file</span>
        </header>

        <div className="px-4 py-2.5 border-b border-[var(--wa-border)] overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 min-w-max">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'image', label: 'Foto' },
                { id: 'video', label: 'Video' },
                { id: 'audio', label: 'Audio' },
                { id: 'document', label: 'Dokumen' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[var(--wa-green)] text-white'
                    : 'bg-[var(--wa-panel-muted)] text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto wa-scroll p-4 sm:p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 gap-2 text-xs text-[var(--wa-text-secondary)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--wa-green)]" />
              <span>Memuat galeri media...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--wa-text-secondary)]">
              Belum ada media untuk kategori ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {items.map((item) => (
                <MediaGalleryCard key={item.id} item={item} />
              ))}
            </div>
          )}

          {hasNextPage && (
            <div className="mt-6 flex justify-center">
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
