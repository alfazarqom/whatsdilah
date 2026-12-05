import React from 'react';

interface ChatLayoutProps {
  header: React.ReactNode;
  messages: React.ReactNode;
  composer: React.ReactNode;
  detailPanel?: React.ReactNode;
  showDetail?: boolean;
}

export function ChatLayout({
  header,
  messages,
  composer,
  detailPanel,
  showDetail = false,
}: ChatLayoutProps) {
  return (
    <div className="flex flex-1 min-h-0 overflow-hidden relative">
      <section className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {header}
        {messages}
        {composer}
      </section>

      {showDetail && detailPanel && (
        <>
          {/* Desktop 3rd Panel (280px) */}
          <div className="hidden xl:flex w-[280px] shrink-0 h-full min-h-0">
            {detailPanel}
          </div>

          {/* Tablet/Mobile Overlay Drawer for Contact Info */}
          <div className="xl:hidden fixed inset-0 z-40 bg-black/45 flex justify-end">
            <div className="w-full max-w-[320px] h-full bg-[var(--wa-panel)] shadow-2xl">
              {detailPanel}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
