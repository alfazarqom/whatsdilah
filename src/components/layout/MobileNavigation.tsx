import { MessageSquare, Users, Image as ImageIcon, Settings } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/chats', label: 'Chat', icon: MessageSquare },
  { to: '/contacts', label: 'Kontak', icon: Users },
  { to: '/media', label: 'Media', icon: ImageIcon },
  { to: '/settings', label: 'Setelan', icon: Settings },
] as const;

export function MobileNavigation() {
  return (
    <nav
      aria-label="Navigasi utama"
      className="lg:hidden shrink-0 bg-[var(--wa-panel)] border-t border-[var(--wa-border)] grid grid-cols-4 h-15"
    >
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              isActive
                ? 'text-[var(--wa-green)] font-semibold'
                : 'text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)]'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div
                className={`px-3 py-1 rounded-full transition-colors ${
                  isActive ? 'bg-[var(--wa-green)]/12' : ''
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-[11px] leading-none">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
