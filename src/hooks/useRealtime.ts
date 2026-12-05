import { useEffect, useRef } from 'react';
import { type InfiniteData, useQueryClient } from '@tanstack/react-query';
import { playNotificationSound } from '@/src/lib/audio';
import { supabase } from '@/src/lib/supabase';
import { resolveMonotonicOutboundStatus } from '@/src/lib/utils';
import { useAppStore } from '@/src/stores/appStore';
import type { AfdilaConversationRow, AfdilaMessageRow } from '@/src/types/database.types';

type MessagesCache = InfiniteData<{ items: AfdilaMessageRow[]; nextCursor: string | null }>;
type ConversationsCache = InfiniteData<{ items: AfdilaConversationRow[]; nextPage: number | null }>;

export function useRealtime() {
  const queryClient = useQueryClient();
  const setRealtimeState = useAppStore((s) => s.setRealtimeState);
  const removeOptimisticMessage = useAppStore((s) => s.removeOptimisticMessage);
  const markConversationReadLocally = useAppStore((s) => s.markConversationReadLocally);
  const hasConnectedOnce = useRef(false);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    setRealtimeState('connecting');

    const channel = supabase
      .channel('afdila-inbox-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'afdila_conversations' },
        (payload) => {
          if (!active) return;
          const row = (payload.new || payload.old) as AfdilaConversationRow | undefined;
          if (!row?.id) return;

          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const updated = payload.new as AfdilaConversationRow;
            queryClient.setQueryData<AfdilaConversationRow | null>(
              ['conversation', updated.id],
              updated
            );

            queryClient.setQueriesData<ConversationsCache>(
              { queryKey: ['conversations'] },
              (oldData) => {
                if (!oldData) return oldData;
                let found = false;
                const nextPages = oldData.pages.map((page) => ({
                  ...page,
                  items: page.items.map((item) => {
                    if (item.id === updated.id) {
                      found = true;
                      return updated;
                    }
                    return item;
                  }),
                }));

                if (!found && nextPages.length > 0) {
                  nextPages[0] = {
                    ...nextPages[0],
                    items: [updated, ...nextPages[0].items],
                  };
                }
                return { ...oldData, pages: nextPages };
              }
            );
          } else if (payload.eventType === 'DELETE') {
            queryClient.invalidateQueries({ queryKey: ['conversations'] });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'afdila_messages' },
        (payload) => {
          if (!active) return;
          if (payload.eventType !== 'INSERT' && payload.eventType !== 'UPDATE') {
            return;
          }

          const incoming = payload.new as AfdilaMessageRow;
          if (!incoming?.id || !incoming.conversation_id) return;

          // Reconcile optimistic message if present
          removeOptimisticMessage(incoming.conversation_id, incoming.id);
          if (incoming.wamid) {
            removeOptimisticMessage(incoming.conversation_id, incoming.wamid);
          }

          // Update active message cache idempotently
          queryClient.setQueryData<MessagesCache>(
            ['messages', incoming.conversation_id],
            (oldData) => {
              if (!oldData || oldData.pages.length === 0) return oldData;

              let updatedExisting = false;
              const nextPages = oldData.pages.map((page) => ({
                ...page,
                items: page.items.map((item) => {
                  const isSame =
                    item.id === incoming.id ||
                    (!!incoming.wamid && item.wamid === incoming.wamid);
                  if (!isSame) return item;
                  updatedExisting = true;
                  const mergedStatus =
                    incoming.direction === 'outbound'
                      ? resolveMonotonicOutboundStatus(item.status, incoming.status)
                      : incoming.status;
                  return { ...item, ...incoming, status: mergedStatus };
                }),
              }));

              if (!updatedExisting) {
                nextPages[0] = {
                  ...nextPages[0],
                  items: [...nextPages[0].items, incoming],
                };
              }

              return { ...oldData, pages: nextPages };
            }
          );

          // If user is currently viewing this chat, keep local read watermark updated
          const state = useAppStore.getState();
          if (
            state.activeConversationId === incoming.conversation_id &&
            incoming.direction === 'inbound'
          ) {
            markConversationReadLocally(
              incoming.conversation_id,
              incoming.received_at || incoming.created_at
            );
          }

          // Deduplicate audio + notification alerts per incoming message (wamid || id)
          if (payload.eventType === 'INSERT' && incoming.direction === 'inbound') {
            const dedupeKey = incoming.wamid || incoming.id;
            const alreadyNotified = notifiedKeysRef.current.has(dedupeKey);

            if (!alreadyNotified) {
              if (notifiedKeysRef.current.size >= 200) {
                const oldest = notifiedKeysRef.current.values().next().value;
                if (oldest) notifiedKeysRef.current.delete(oldest);
              }
              notifiedKeysRef.current.add(dedupeKey);

              // Play audio notification when app is active/visible
              if (
                state.soundEnabled &&
                typeof document !== 'undefined' &&
                document.visibilityState === 'visible'
              ) {
                void playNotificationSound(state.soundPreset);
              }

              // Trigger Web Notification when app is hidden or viewing another chat
              if (
                state.notificationsEnabled &&
                typeof Notification !== 'undefined' &&
                Notification.permission === 'granted' &&
                (document.hidden || state.activeConversationId !== incoming.conversation_id)
              ) {
                let conv = queryClient.getQueryData<AfdilaConversationRow | null>([
                  'conversation',
                  incoming.conversation_id,
                ]);
                if (!conv) {
                  const lists = queryClient.getQueriesData<ConversationsCache>({
                    queryKey: ['conversations'],
                  });
                  for (const [, cache] of lists) {
                    const match = cache?.pages
                      .flatMap((p) => p.items)
                      .find((item) => item.id === incoming.conversation_id);
                    if (match) {
                      conv = match;
                      break;
                    }
                  }
                }

                const sender = conv?.display_name || conv?.wa_id || 'Pesan WhatsApp Baru';
                const preview = state.messagePreviewEnabled
                  ? incoming.body || incoming.caption || `Mengirim ${incoming.message_type}`
                  : 'Pesan baru diterima';

                const notifOptions: NotificationOptions & { renotify?: boolean } = {
                  body: preview,
                  icon: '/pwa-192x192.png',
                  badge: '/pwa-192x192.png',
                  tag: `afdila-${incoming.wamid || incoming.conversation_id}`,
                  renotify: true,
                  data: {
                    conversationId: incoming.conversation_id,
                    wamid: incoming.wamid || null,
                    url: `/chats/${incoming.conversation_id}`,
                  },
                };

                const showWindowNotificationFallback = () => {
                  try {
                    const notification = new Notification(sender, notifOptions);
                    notification.onclick = () => {
                      try {
                        window.focus();
                      } catch {
                        // ignore focus error
                      }
                      window.dispatchEvent(
                        new CustomEvent('afdila:navigate', {
                          detail: {
                            path: `/chats/${incoming.conversation_id}`,
                            conversationId: incoming.conversation_id,
                          },
                        })
                      );
                      notification.close();
                    };
                  } catch {
                    // ignore notification error on unsupported mobile browsers
                  }
                };

                if ('serviceWorker' in navigator) {
                  void navigator.serviceWorker
                    .getRegistration()
                    .then((reg) => {
                      if (reg && reg.active) {
                        return reg.showNotification(sender, notifOptions);
                      }
                      showWindowNotificationFallback();
                      return undefined;
                    })
                    .catch(() => {
                      showWindowNotificationFallback();
                    });
                } else {
                  showWindowNotificationFallback();
                }
              }
            }
          }

          // Refresh media gallery if new media arrives
          if (incoming.media_id) {
            queryClient.invalidateQueries({ queryKey: ['media-gallery'] });
          }
        }
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === 'SUBSCRIBED') {
          setRealtimeState('connected');
          if (hasConnectedOnce.current) {
            // Resync after reconnect to ensure zero missed events
            queryClient.invalidateQueries({ queryKey: ['conversations'] });
            const activeId = useAppStore.getState().activeConversationId;
            if (activeId) {
              queryClient.invalidateQueries({ queryKey: ['messages', activeId] });
            }
          }
          hasConnectedOnce.current = true;
        } else if (status === 'CHANNEL_ERROR') {
          setRealtimeState('error');
        } else if (status === 'TIMED_OUT') {
          setRealtimeState('reconnecting');
        } else if (status === 'CLOSED') {
          setRealtimeState('disconnected');
        }
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [queryClient, setRealtimeState, removeOptimisticMessage, markConversationReadLocally]);
}
