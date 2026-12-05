import { Image as ImageIcon, MessageSquare, Settings, Users } from 'lucide-react';
import { NavLink, useParams } from 'react-router-dom';
import { ConversationList } from '@/src/components/chat/ConversationList';
import { PWAInstallButton } from '@/src/components/ui/PWAInstallButton';

const SIDEBAR_TABS = [
  { to: '/chats', label: 'Chat', icon: MessageSquare },
  { to: '/contacts', label: 'Kontak', icon: Users },
  { to: '/media', label: 'Media', icon: ImageIcon },
  { to: '/settings', label: 'Setelan', icon: Settings },
] as const;

export function Sidebar() {
  const { conversationId } = useParams<{ conversationId: string }>();

  return (
    <aside className="flex flex-col h-full min-h-0 w-full lg:w-[320px] shrink-0 bg-[var(--wa-panel)] lg:border-r border-[var(--wa-border)]">
      {/* Brand Header */}
      <header className="h-14 shrink-0 px-4 bg-[var(--wa-primary)] text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon.svg"
            alt="Afdila"
            className="h-7 w-7 rounded-lg shrink-0"
          />
          <span className="text-base font-bold tracking-tight whitespace-nowrap truncate">
            Afdila Inbox
          </span>
        </div>

        <div className="shrink-0">
          <PWAInstallButton variant="compact" />
        </div>
      </header>

      {/* Desktop Navigation Strip */}
      <nav
        aria-label="Navigasi desktop"
        className="hidden lg:grid grid-cols-4 border-b border-[var(--wa-border)] bg-[var(--wa-panel-muted)] shrink-0"
      >
        {SIDEBAR_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors border-b-2 ${
                isActive
                  ? 'border-[var(--wa-green)] text-[var(--wa-green)] bg-[var(--wa-panel)]'
                  : 'border-transparent text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)]'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Conversation List */}
      <div className="flex-1 min-h-0">
        <ConversationList activeConversationId={conversationId} />
      </div>
    </aside>
  );
}
