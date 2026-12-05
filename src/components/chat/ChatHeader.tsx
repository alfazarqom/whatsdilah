import { ArrowLeft, Info, Layers } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatWaPhoneDisplay, getAvatarTone, getInitials } from '@/src/lib/utils';
import type { ConversationViewModel } from '@/src/types/conversation.types';

interface ChatHeaderProps {
  conversation: ConversationViewModel;
  onOpenInteractive: () => void;
  onToggleInfo: () => void;
  showBackButton?: boolean;
}

export function ChatHeader({
  conversation,
  onOpenInteractive,
  onToggleInfo,
  showBackButton = true,
}: ChatHeaderProps) {
  const navigate = useNavigate();
  const initials = getInitials(conversation.title);
  const tone = getAvatarTone(conversation.wa_id);

  return (
    <header className="h-14 shrink-0 px-2 sm:px-4 bg-[var(--wa-panel-muted)] border-b border-[var(--wa-border)] flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        {showBackButton && (
          <button
            type="button"
            onClick={() => navigate('/chats')}
            aria-label="Kembali ke daftar percakapan"
            className="lg:hidden min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--wa-text-primary)] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleInfo}
          className="flex items-center gap-2.5 min-w-0 text-left py-1 pr-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
        >
          <div
            className={`h-10 w-10 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 select-none ${tone}`}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <h1 className="text-[15px] font-semibold text-[var(--wa-text-primary)] truncate leading-tight">
              {conversation.title}
            </h1>
            <p className="text-[11.5px] font-mono-tabular text-[var(--wa-text-secondary)] truncate mt-0.5">
              {formatWaPhoneDisplay(conversation.wa_id)}
            </p>
          </div>
        </button>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenInteractive}
          title="Kirim Interactive / Template Message"
          className="min-h-[40px] px-3 rounded-lg bg-[var(--wa-green)]/12 text-[var(--wa-green)] hover:bg-[var(--wa-green)]/20 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Layers className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Interaktif</span>
        </button>

        <button
          type="button"
          onClick={onToggleInfo}
          aria-label="Detail kontak"
          title="Detail kontak & media"
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
        >
          <Info className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
