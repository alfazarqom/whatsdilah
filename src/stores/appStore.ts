import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UIMessage } from '@/src/types/message.types';

export type ThemePreference = 'light' | 'dark' | 'system';
export type RealtimeConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

interface AppState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  localReadAtByConversation: Record<string, string>;
  markConversationReadLocally: (conversationId: string, timestamp?: string) => void;
  optimisticMessages: Record<string, UIMessage[]>;
  addOptimisticMessage: (conversationId: string, msg: UIMessage) => void;
  updateOptimisticMessage: (
    conversationId: string,
    clientTempId: string,
    patch: Partial<UIMessage>
  ) => void;
  removeOptimisticMessage: (conversationId: string, clientTempIdOrRealId: string) => void;
  realtimeState: RealtimeConnectionState;
  setRealtimeState: (state: RealtimeConnectionState) => void;
}

export function applyThemeToDom(preference: ThemePreference): 'light' | 'dark' {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const resolved: 'light' | 'dark' =
    preference === 'system' ? (prefersDark ? 'dark' : 'light') : preference;

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolved === 'dark' ? '#202c33' : '#075e54');
    }
  }
  try {
    localStorage.setItem('afdila-theme', preference);
  } catch {
    // ignore storage restriction
  }
  return resolved;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => {
        applyThemeToDom(theme);
        set({ theme });
      },
      notificationsEnabled: false,
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
      activeConversationId: null,
      setActiveConversationId: (activeConversationId) => set({ activeConversationId }),
      localReadAtByConversation: {},
      markConversationReadLocally: (conversationId, timestamp) =>
        set((state) => {
          const nextTs = timestamp || new Date().toISOString();
          const prevTs = state.localReadAtByConversation[conversationId];
          if (prevTs && Date.parse(prevTs) >= Date.parse(nextTs)) {
            return state;
          }
          return {
            localReadAtByConversation: {
              ...state.localReadAtByConversation,
              [conversationId]: nextTs,
            },
          };
        }),
      optimisticMessages: {},
      addOptimisticMessage: (conversationId, msg) =>
        set((state) => ({
          optimisticMessages: {
            ...state.optimisticMessages,
            [conversationId]: [...(state.optimisticMessages[conversationId] || []), msg],
          },
        })),
      updateOptimisticMessage: (conversationId, clientTempId, patch) =>
        set((state) => ({
          optimisticMessages: {
            ...state.optimisticMessages,
            [conversationId]: (state.optimisticMessages[conversationId] || []).map((m) =>
              m.clientTempId === clientTempId ? { ...m, ...patch } : m
            ),
          },
        })),
      removeOptimisticMessage: (conversationId, key) =>
        set((state) => ({
          optimisticMessages: {
            ...state.optimisticMessages,
            [conversationId]: (state.optimisticMessages[conversationId] || []).filter(
              (m) => m.clientTempId !== key && m.id !== key && m.wamid !== key
            ),
          },
        })),
      realtimeState: 'connecting',
      setRealtimeState: (realtimeState) => set({ realtimeState }),
    }),
    {
      name: 'afdila-ui-preferences',
      partialize: (state) => ({
        theme: state.theme,
        notificationsEnabled: state.notificationsEnabled,
        localReadAtByConversation: state.localReadAtByConversation,
      }),
    }
  )
);
