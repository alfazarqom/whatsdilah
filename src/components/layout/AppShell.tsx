import React from 'react';
import { OfflineBanner } from '@/src/components/ui/OfflineBanner';
import { PWAUpdateToast } from '@/src/components/ui/PWAUpdateToast';
import { MobileNavigation } from './MobileNavigation';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  children: React.ReactNode;
  /** On mobile, hide the sidebar when inside a sub-page or chat detail */
  hideSidebarOnMobile?: boolean;
  /** On mobile, hide bottom navigation (e.g. full-screen chat detail) */
  hideMobileNav?: boolean;
  /** On mobile, show the sidebar directly as the main view (e.g. /chats index) */
  mobilePrimarySidebarOnly?: boolean;
}

export function AppShell({
  children,
  hideSidebarOnMobile = true,
  hideMobileNav = false,
  mobilePrimarySidebarOnly = false,
}: AppShellProps) {
  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--wa-background)]">
      <PWAUpdateToast />
      <OfflineBanner />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Sidebar: visible always on lg:, and on mobile only when mobilePrimarySidebarOnly or !hideSidebarOnMobile */}
        <div
          className={`${
            mobilePrimarySidebarOnly
              ? 'flex w-full lg:w-[320px] shrink-0'
              : hideSidebarOnMobile
                ? 'hidden lg:flex lg:w-[320px] shrink-0'
                : 'flex w-full lg:w-[320px] shrink-0'
          } h-full min-h-0`}
        >
          <Sidebar />
        </div>

        {/* Main Content Panel */}
        <main
          className={`${
            mobilePrimarySidebarOnly ? 'hidden lg:flex' : 'flex'
          } flex-1 min-w-0 min-h-0 flex-col overflow-hidden`}
        >
          {children}
        </main>
      </div>

      {!hideMobileNav && <MobileNavigation />}
    </div>
  );
}
