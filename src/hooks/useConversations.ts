import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { fetchConversationById, fetchConversationsPage } from '@/src/services/conversation.service';
import { useAppStore } from '@/src/stores/appStore';
import type { ConversationFilter, ConversationViewModel } from '@/src/types/conversation.types';
import type { AfdilaConversationRow } from '@/src/types/database.types';

export function mapConversationToViewModel(
  row: AfdilaConversationRow,
  localReadAtMap: Record<string, string>
): ConversationViewModel {
  const localReadAt = localReadAtMap[row.id];
  let effectiveUnread = row.unread_count ?? 0;

  // If user opened this conversation locally after its latest message timestamp,
  // suppress the badge locally since anon cannot UPDATE unread_count in DB.
  if (localReadAt && row.last_message_at) {
    const readMs = Date.parse(localReadAt);
    const msgMs = Date.parse(row.last_message_at);
    if (!Number.isNaN(readMs) && !Number.isNaN(msgMs) && readMs >= msgMs) {
      effectiveUnread = 0;
    }
  }

  return {
    ...row,
    title: row.display_name?.trim() || row.wa_id,
    effectiveUnreadCount: effectiveUnread,
    sortTimestamp: row.last_message_at || row.updated_at || row.created_at,
  };
}

export function useConversations(search = '', filter: ConversationFilter = 'all') {
  const localReadAtMap = useAppStore((s) => s.localReadAtByConversation);

  const query = useInfiniteQuery({
    queryKey: ['conversations', search.trim()],
    queryFn: ({ pageParam }) =>
      fetchConversationsPage({
        page: pageParam,
        pageSize: 30,
        search,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    staleTime: 30_000,
  });

  const conversations = useMemo(() => {
    const rawItems = query.data?.pages.flatMap((p) => p.items) ?? [];
    const seen = new Set<string>();
    const deduped: ConversationViewModel[] = [];
    for (const row of rawItems) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      const vm = mapConversationToViewModel(row, localReadAtMap);
      if (filter === 'unread' && vm.effectiveUnreadCount <= 0) continue;
      deduped.push(vm);
    }
    deduped.sort((a, b) => Date.parse(b.sortTimestamp) - Date.parse(a.sortTimestamp));
    return deduped;
  }, [query.data, localReadAtMap, filter]);

  return {
    ...query,
    conversations,
  };
}

export function useConversationDetail(conversationId: string | undefined) {
  const localReadAtMap = useAppStore((s) => s.localReadAtByConversation);

  const query = useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: () => fetchConversationById(conversationId!),
    enabled: !!conversationId,
    staleTime: 30_000,
  });

  const conversation = useMemo(() => {
    if (!query.data) return null;
    return mapConversationToViewModel(query.data, localReadAtMap);
  }, [query.data, localReadAtMap]);

  return {
    ...query,
    conversation,
  };
}
