import { ArrowDown, Loader2, RefreshCw } from 'lucide-react';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { formatDateSeparator, getDateKey, getMessageEffectiveTimestamp } from '@/src/lib/utils';
import type { UIMessage } from '@/src/types/message.types';
import { DateSeparator } from '../messages/DateSeparator';
import { MessageBubble } from './MessageBubble';

interface MessageListProps {
  conversationId: string;
  messages: UIMessage[];
  contactName?: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadOlder: () => Promise<unknown>;
  onRetry: () => void;
  onReact: (targetWamid: string, emoji: string) => void;
}

export function MessageList({
  conversationId,
  messages,
  contactName,
  isLoading,
  isError,
  errorMessage,
  hasNextPage,
  isFetchingNextPage,
  onLoadOlder,
  onRetry,
  onReact,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const prevChatIdRef = useRef<string | null>(null);
  const prevMessageCountRef = useRef<number>(0);
  const stickToBottomRef = useRef(true);
  const restoringScrollRef = useRef<{ prevHeight: number; prevTop: number } | null>(null);

  const scrollToBottom = (behavior: ScrollBehavior = 'auto') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  // Reset scroll to bottom when switching conversation
  useEffect(() => {
    if (prevChatIdRef.current !== conversationId) {
      prevChatIdRef.current = conversationId;
      prevMessageCountRef.current = 0;
      stickToBottomRef.current = true;
      setShowScrollBottom(false);
    }
  }, [conversationId]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    if (restoringScrollRef.current) {
      const { prevHeight, prevTop } = restoringScrollRef.current;
      const heightDiff = el.scrollHeight - prevHeight;
      el.scrollTop = prevTop + heightDiff;
      restoringScrollRef.current = null;
      prevMessageCountRef.current = messages.length;
      return;
    }

    if (messages.length > prevMessageCountRef.current) {
      const isInitialLoad = prevMessageCountRef.current === 0;
      if (isInitialLoad || stickToBottomRef.current) {
        scrollToBottom(isInitialLoad ? 'auto' : 'smooth');
      }
    }
    prevMessageCountRef.current = messages.length;
  }, [messages]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    stickToBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom && messages.length > 0);
  };

  const handleLoadOlder = async () => {
    const el = scrollRef.current;
    if (el) {
      restoringScrollRef.current = {
        prevHeight: el.scrollHeight,
        prevTop: el.scrollTop,
      };
    }
    await onLoadOlder();
  };

  return (
    <div className="relative flex-1 min-h-0 flex flex-col wa-chat-wallpaper">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto wa-scroll px-3 sm:px-6 py-4"
      >
        {hasNextPage && (
          <div className="flex justify-center mb-4">
            <button
              type="button"
              onClick={() => void handleLoadOlder()}
              disabled={isFetchingNextPage}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--wa-panel)] border border-[var(--wa-border)] text-xs font-medium text-[var(--wa-text-primary)] shadow-xs hover:bg-[var(--wa-hover)] disabled:opacity-50 cursor-pointer"
            >
              {isFetchingNextPage && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Muat pesan sebelumnya
            </button>
          </div>
        )}

        {isLoading && (
          <div className="flex flex-col items-center justify-center py-12 gap-2 text-xs text-[var(--wa-text-secondary)]">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--wa-green)]" />
            <span>Memuat riwayat percakapan...</span>
          </div>
        )}

        {!isLoading && isError && (
          <div className="mx-auto max-w-sm my-8 rounded-xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-4 text-center space-y-2.5">
            <p className="text-sm text-red-600 dark:text-red-400">
              {errorMessage || 'Gagal memuat riwayat pesan.'}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--wa-green)] text-white text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba lagi
            </button>
          </div>
        )}

        {!isLoading && !isError && messages.length === 0 && (
          <div className="mx-auto max-w-xs my-10 rounded-xl bg-[var(--wa-panel)]/90 border border-[var(--wa-border)] px-4 py-3 text-center">
            <p className="text-xs text-[var(--wa-text-secondary)]">
              Belum ada pesan dalam percakapan ini. Mulai kirim pesan di bawah.
            </p>
          </div>
        )}

        {messages.map((msg, idx) => {
          const ts = getMessageEffectiveTimestamp(msg);
          const dateKey = getDateKey(ts);
          const prevMsg = idx > 0 ? messages[idx - 1] : null;
          const prevDateKey = prevMsg
            ? getDateKey(getMessageEffectiveTimestamp(prevMsg))
            : null;
          const showDate = dateKey !== prevDateKey;

          return (
            <React.Fragment key={msg.clientTempId || msg.id}>
              {showDate && <DateSeparator label={formatDateSeparator(ts)} />}
              <MessageBubble
                message={msg}
                contactName={contactName}
                onReact={onReact}
              />
            </React.Fragment>
          );
        })}
      </div>

      {showScrollBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom('smooth')}
          aria-label="Gulir ke pesan terbaru"
          className="absolute bottom-4 right-4 z-10 h-10 w-10 rounded-full bg-[var(--wa-panel)] border border-[var(--wa-border)] text-[var(--wa-text-primary)] shadow-md flex items-center justify-center hover:bg-[var(--wa-hover)] cursor-pointer"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
