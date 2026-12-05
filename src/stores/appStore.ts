import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SoundPreset } from '@/src/lib/audio';
import type { UIMessage } from '@/src/types/message.types';

export type ThemePreference = 'light' | 'dark' | 'system';
export type RealtimeConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function generateDeviceToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

interface AppState {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  deviceId: string;
  deviceToken: string;
  pushEnabled: boolean;
  setPushEnabled: (enabled: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  soundPreset: SoundPreset;
  setSoundPreset: (preset: SoundPreset) => void;
  messagePreviewEnabled: boolean;
  setMessagePreviewEnabled: (enabled: boolean) => void;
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
      deviceId: generateDeviceId(),
      deviceToken: generateDeviceToken(),
      pushEnabled: false,
      setPushEnabled: (pushEnabled) => set({ pushEnabled }),
      soundEnabled: true,
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
      soundPreset: 'chime',
      setSoundPreset: (soundPreset) => set({ soundPreset }),
      messagePreviewEnabled: true,
      setMessagePreviewEnabled: (messagePreviewEnabled) => set({ messagePreviewEnabled }),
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
        deviceId: state.deviceId,
        deviceToken: state.deviceToken,
        pushEnabled: state.pushEnabled,
        soundEnabled: state.soundEnabled,
        soundPreset: state.soundPreset,
        messagePreviewEnabled: state.messagePreviewEnabled,
        localReadAtByConversation: state.localReadAtByConversation,
      }),
    }
  )
);
