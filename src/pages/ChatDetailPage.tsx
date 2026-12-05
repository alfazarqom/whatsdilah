import { Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ChatHeader } from '@/src/components/chat/ChatHeader';
import { ContactDetailPanel } from '@/src/components/chat/ContactDetailPanel';
import { MessageComposer } from '@/src/components/chat/MessageComposer';
import { MessageList } from '@/src/components/chat/MessageList';
import { AppShell } from '@/src/components/layout/AppShell';
import { ChatLayout } from '@/src/components/layout/ChatLayout';
import { InteractiveBuilderModal } from '@/src/features/interactive/InteractiveBuilderModal';
import { useConversationDetail } from '@/src/hooks/useConversations';
import { useMessages } from '@/src/hooks/useMessages';
import { sendReactionMessage } from '@/src/services/message.service';
import { useAppStore } from '@/src/stores/appStore';

export function ChatDetailPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const [infoOpen, setInfoOpen] = useState(false);
  const [interactiveOpen, setInteractiveOpen] = useState(false);

  const setActiveConversationId = useAppStore((s) => s.setActiveConversationId);
  const markConversationReadLocally = useAppStore((s) => s.markConversationReadLocally);
  const queryClient = useQueryClient();

  const {
    conversation,
    isLoading: loadingConv,
    isError: isConvError,
    refetch: refetchConv,
  } = useConversationDetail(conversationId);

  const {
    messages,
    isLoading: loadingMsgs,
    isError: isMsgsError,
    error: msgsError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch: refetchMsgs,
  } = useMessages(conversationId);

  useEffect(() => {
    if (!conversationId) return;
    setActiveConversationId(conversationId);
    markConversationReadLocally(conversationId);
    return () => {
      setActiveConversationId(null);
    };
  }, [conversationId, setActiveConversationId, markConversationReadLocally]);

  useEffect(() => {
    if (conversation?.id && conversation.last_message_at) {
      markConversationReadLocally(conversation.id, conversation.last_message_at);
    }
  }, [conversation?.id, conversation?.last_message_at, markConversationReadLocally]);

  const handleReact = async (targetWamid: string, emoji: string) => {
    if (!conversation) return;
    try {
      await sendReactionMessage(conversation.wa_id, {
        message_id: targetWamid,
        emoji,
      });
      void queryClient.invalidateQueries({ queryKey: ['messages', conversation.id] });
    } catch {
      // Error surfaced cleanly via next query/composer if needed
    }
  };

  if (loadingConv) {
    return (
      <AppShell hideSidebarOnMobile hideMobileNav>
        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-xs text-[var(--wa-text-secondary)] wa-chat-wallpaper">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--wa-green)]" />
          <span>Membuka percakapan...</span>
        </div>
      </AppShell>
    );
  }

  if (isConvError || !conversation) {
    return (
      <AppShell hideSidebarOnMobile hideMobileNav>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 wa-chat-wallpaper">
          <p className="text-sm font-medium text-[var(--wa-text-primary)]">
            Percakapan tidak ditemukan atau gagal dimuat.
          </p>
          <button
            type="button"
            onClick={() => void refetchConv()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--wa-green)] text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat ulang
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell hideSidebarOnMobile hideMobileNav>
      <ChatLayout
        showDetail={infoOpen}
        header={
          <ChatHeader
            conversation={conversation}
            onOpenInteractive={() => setInteractiveOpen(true)}
            onToggleInfo={() => setInfoOpen((v) => !v)}
          />
        }
        messages={
          <MessageList
            conversationId={conversation.id}
            messages={messages}
            contactName={conversation.display_name || undefined}
            isLoading={loadingMsgs}
            isError={isMsgsError}
            errorMessage={msgsError instanceof Error ? msgsError.message : undefined}
            hasNextPage={!!hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadOlder={() => fetchNextPage()}
            onRetry={() => void refetchMsgs()}
            onReact={(wamid, emoji) => void handleReact(wamid, emoji)}
          />
        }
        composer={
          <MessageComposer
            conversationId={conversation.id}
            recipientWaId={conversation.wa_id}
            onOpenInteractive={() => setInteractiveOpen(true)}
          />
        }
        detailPanel={
          <ContactDetailPanel
            conversation={conversation}
            messages={messages}
            onClose={() => setInfoOpen(false)}
          />
        }
      />

      <InteractiveBuilderModal
        open={interactiveOpen}
        onClose={() => setInteractiveOpen(false)}
        conversationId={conversation.id}
        recipientWaId={conversation.wa_id}
      />
    </AppShell>
  );
}
