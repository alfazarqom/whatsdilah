import { MessageSquare } from 'lucide-react';
import { useEffect } from 'react';
import { AppShell } from '@/src/components/layout/AppShell';
import { useAppStore } from '@/src/stores/appStore';

export function ChatsPage() {
  const setActiveConversationId = useAppStore((s) => s.setActiveConversationId);

  useEffect(() => {
    setActiveConversationId(null);
  }, [setActiveConversationId]);

  return (
    <AppShell mobilePrimarySidebarOnly>
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-8 text-center wa-chat-wallpaper">
        <div className="max-w-md rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-8 shadow-xs space-y-3">
          <div className="h-14 w-14 rounded-2xl bg-[var(--wa-green)]/12 text-[var(--wa-green)] flex items-center justify-center mx-auto">
            <MessageSquare className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-[var(--wa-text-primary)]">
            Afdila WhatsApp Inbox
          </h1>
          <p className="text-sm text-[var(--wa-text-secondary)] leading-relaxed">
            Pilih percakapan di sebelah kiri untuk membaca riwayat pesan, mengirim media,
            atau mengirim pesan interaktif melalui WhatsApp Cloud API.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
