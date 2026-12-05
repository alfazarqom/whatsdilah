import { NavLink } from 'react-router-dom';
import {
  formatConversationListTime,
  formatWaPhoneDisplay,
  getAvatarTone,
  getInitials,
} from '@/src/lib/utils';
import type { ConversationViewModel } from '@/src/types/conversation.types';

interface ConversationItemProps {
  conversation: ConversationViewModel;
  isActive?: boolean;
}

export function ConversationItem({ conversation, isActive }: ConversationItemProps) {
  const title = conversation.title;
  const initials = getInitials(title);
  const tone = getAvatarTone(conversation.wa_id);
  const timeLabel = formatConversationListTime(conversation.sortTimestamp);
  const preview = conversation.last_message_preview || formatWaPhoneDisplay(conversation.wa_id);

  return (
    <NavLink
      to={`/chats/${conversation.id}`}
      className={`flex items-center gap-3 px-4 py-3 min-h-[68px] border-b border-[var(--wa-border)]/70 transition-colors ${
        isActive
          ? 'bg-[var(--wa-active)]'
          : 'hover:bg-[var(--wa-hover)]'
      }`}
    >
      <div
        className={`h-12 w-12 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 select-none ${tone}`}
      >
        {initials}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[15px] font-semibold text-[var(--wa-text-primary)] truncate">
            {title}
          </p>
          <span
            className={`text-[11px] tabular-nums shrink-0 ${
              conversation.effectiveUnreadCount > 0
                ? 'text-[var(--wa-green)] font-semibold'
                : 'text-[var(--wa-text-secondary)]'
            }`}
          >
            {timeLabel}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 mt-0.5">
          <p className="text-[13px] text-[var(--wa-text-secondary)] truncate">{preview}</p>
          {conversation.effectiveUnreadCount > 0 && (
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--wa-accent)] text-[#111b21] text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0">
              {conversation.effectiveUnreadCount > 99 ? '99+' : conversation.effectiveUnreadCount}
            </span>
          )}
        </div>
      </div>
    </NavLink>
  );
}
