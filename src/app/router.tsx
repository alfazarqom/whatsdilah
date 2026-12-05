import { Loader2 } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ChatsPage } from '@/src/pages/ChatsPage';

const ChatDetailPage = lazy(() =>
  import('@/src/pages/ChatDetailPage').then((m) => ({ default: m.ChatDetailPage }))
);
const ContactsPage = lazy(() =>
  import('@/src/pages/ContactsPage').then((m) => ({ default: m.ContactsPage }))
);
const MediaPage = lazy(() =>
  import('@/src/pages/MediaPage').then((m) => ({ default: m.MediaPage }))
);
const SettingsPage = lazy(() =>
  import('@/src/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteFallback() {
  return (
    <div className="h-full w-full flex items-center justify-center bg-[var(--wa-background)]">
      <Loader2 className="h-6 w-6 animate-spin text-[var(--wa-green)]" />
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/chats" replace />} />
          <Route path="/chats" element={<ChatsPage />} />
          <Route path="/chats/:conversationId" element={<ChatDetailPage />} />
          <Route path="/contacts" element={<ContactsPage />} />
          <Route path="/media" element={<MediaPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/chats" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
