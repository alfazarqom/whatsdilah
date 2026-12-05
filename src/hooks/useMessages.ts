import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { getMessageEffectiveTimestamp, resolveMonotonicOutboundStatus } from '@/src/lib/utils';
import { fetchMessagesPage } from '@/src/services/message.service';
import { useAppStore } from '@/src/stores/appStore';
import type { AfdilaMessageRow } from '@/src/types/database.types';
import type { UIMessage } from '@/src/types/message.types';

const EMPTY_OPTIMISTIC: UIMessage[] = [];

export function useMessages(conversationId: string | undefined) {
  const optimisticForChat = useAppStore((s) =>
    conversationId ? s.optimisticMessages[conversationId] ?? EMPTY_OPTIMISTIC : EMPTY_OPTIMISTIC
  );

  const query = useInfiniteQuery({
    queryKey: ['messages', conversationId],
    queryFn: ({ pageParam }) =>
      fetchMessagesPage({
        conversationId: conversationId!,
        beforeCreatedAt: pageParam,
        pageSize: 35,
      }),
    enabled: !!conversationId,
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 30_000,
  });

  const messages = useMemo<UIMessage[]>(() => {
    const pages = query.data?.pages ?? [];
    // pages[0] is newest, pages[1] is older -> reverse page order so oldest is first
    const orderedPages = [...pages].reverse();
    const byKey = new Map<string, UIMessage>();

    const upsert = (row: AfdilaMessageRow, isOptimistic = false, clientTempId?: string) => {
      const existing = byKey.get(row.id);
      const effectiveIso = getMessageEffectiveTimestamp(row);
      const sortTimeMs = Date.parse(effectiveIso) || Date.parse(row.created_at) || Date.now();
      const status =
        row.direction === 'outbound' && existing
          ? resolveMonotonicOutboundStatus(existing.status, row.status)
          : row.status;

      byKey.set(row.id, {
        ...row,
        status,
        isOptimistic,
        clientTempId,
        sortTimeMs,
      });
    };

    for (const page of orderedPages) {
      for (const row of page.items) {
        upsert(row);
      }
    }

    // Reconcile optimistic messages: skip any already present by id or wamid
    const existingWamids = new Set(
      Array.from(byKey.values())
        .map((m) => m.wamid)
        .filter((w): w is string => !!w)
    );

    for (const opt of optimisticForChat) {
      if (byKey.has(opt.id)) continue;
      if (opt.wamid && existingWamids.has(opt.wamid)) continue;
      byKey.set(opt.clientTempId || opt.id, opt);
    }

    return Array.from(byKey.values()).sort((a, b) => {
      if (a.sortTimeMs !== b.sortTimeMs) return a.sortTimeMs - b.sortTimeMs;
      return a.created_at.localeCompare(b.created_at);
    });
  }, [query.data, optimisticForChat]);

  return {
    ...query,
    messages,
  };
}
