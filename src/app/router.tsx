import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { ChatDetailPage } from '@/src/pages/ChatDetailPage';
import { ChatsPage } from '@/src/pages/ChatsPage';
import { ContactsPage } from '@/src/pages/ContactsPage';
import { MediaPage } from '@/src/pages/MediaPage';
import { SettingsPage } from '@/src/pages/SettingsPage';

function resolveSafeChatPath(rawUrl: unknown, rawConversationId: unknown): string {
  if (typeof rawConversationId === 'string') {
    const cleanId = rawConversationId.trim();
    if (/^[a-zA-Z0-9_-]{4,128}$/.test(cleanId)) {
      return `/chats/${cleanId}`;
    }
  }
  if (typeof rawUrl === 'string') {
    const cleanUrl = rawUrl.trim();
    if (cleanUrl === '/chats') return '/chats';
    const match = /^\/chats\/([a-zA-Z0-9_-]{4,128})$/.exec(cleanUrl);
    if (match) {
      return `/chats/${match[1]}`;
    }
  }
  return '/chats';
}

function NotificationNavigationListener() {
  const navigate = useNavigate();

  useEffect(() => {
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown; url?: unknown; conversationId?: unknown } | null;
      if (!data || data.type !== 'AFDILA_NAVIGATE') return;
      navigate(resolveSafeChatPath(data.url, data.conversationId));
    };

    const handleCustomNavigate = (event: Event) => {
      const customEvent = event as CustomEvent<{ path?: unknown; conversationId?: unknown }>;
      const detail = customEvent.detail;
      if (!detail) return;
      navigate(resolveSafeChatPath(detail.path, detail.conversationId));
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    window.addEventListener('afdila:navigate', handleCustomNavigate);

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      window.removeEventListener('afdila:navigate', handleCustomNavigate);
    };
  }, [navigate]);

  return null;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <NotificationNavigationListener />
      <Routes>
        <Route path="/" element={<Navigate to="/chats" replace />} />
        <Route path="/chats" element={<ChatsPage />} />
        <Route path="/chats/:conversationId" element={<ChatDetailPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/media" element={<MediaPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/chats" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
