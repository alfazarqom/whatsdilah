import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
  type PrecacheEntry,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly } from 'workbox-strategies';

interface SWWindowClient {
  url: string;
  focused?: boolean;
  visibilityState?: string;
  focus: () => Promise<SWWindowClient>;
  postMessage: (message: unknown) => void;
}

interface SWPushEvent extends Event {
  data?: {
    json: () => unknown;
    text: () => string;
  };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWNotificationClickEvent extends Event {
  notification: {
    data?: Record<string, unknown>;
    close: () => void;
  };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SWExtendableMessageEvent extends Event {
  data?: {
    type?: string;
  };
}

declare global {
  interface Window {
    __WB_MANIFEST?: Array<PrecacheEntry | string>;
  }
}

interface SWGlobalScope {
  location: Location;
  skipWaiting: () => Promise<void>;
  clients: {
    matchAll: (options?: {
      type?: 'window' | 'worker' | 'sharedworker' | 'all';
      includeUncontrolled?: boolean;
    }) => Promise<SWWindowClient[]>;
    openWindow: (url: string) => Promise<SWWindowClient | null>;
  };
  registration: {
    showNotification: (
      title: string,
      options?: NotificationOptions & { renotify?: boolean }
    ) => Promise<void>;
  };
  addEventListener: (
    type: string,
    listener: (event: Event) => void
  ) => void;
}

const sw = self as unknown as SWGlobalScope;

// Preserve prompt-based PWA update lifecycle
sw.addEventListener('message', (event) => {
  const msgEvent = event as SWExtendableMessageEvent;
  if (msgEvent.data?.type === 'SKIP_WAITING') {
    void sw.skipWaiting();
  }
});

clientsClaim();
cleanupOutdatedCaches();

const manifest = self.__WB_MANIFEST || [];
precacheAndRoute(manifest);

// Never cache Supabase REST, Realtime, or Edge Function traffic
registerRoute(/^https:\/\/.*\.supabase\.co\/.*/i, new NetworkOnly());

// Cache Google Fonts stylesheets and font files
registerRoute(
  /^https:\/\/fonts\.googleapis\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-stylesheets',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

registerRoute(
  /^https:\/\/fonts\.gstatic\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-webfonts',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

// SPA navigation fallback when index.html is precached (production build)
if (manifest.length > 0) {
  try {
    const navHandler = createHandlerBoundToURL('/index.html');
    registerRoute(new NavigationRoute(navHandler, { denylist: [/^\/api\//] }));
  } catch {
    // Fallback skipped if index.html is absent in dev manifest
  }
}

interface PushPayloadData {
  title?: unknown;
  body?: unknown;
  conversationId?: unknown;
  wamid?: unknown;
  tag?: unknown;
  url?: unknown;
}

function parsePushPayload(event: SWPushEvent): {
  title: string;
  body: string;
  conversationId: string | null;
  wamid: string | null;
  tag: string;
  url: string;
} {
  let raw: PushPayloadData = {};
  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        raw = parsed as PushPayloadData;
      }
    }
  } catch {
    try {
      const textBody = event.data?.text();
      if (textBody) {
        raw = { body: textBody };
      }
    } catch {
      raw = {};
    }
  }

  const conversationId =
    typeof raw.conversationId === 'string' && raw.conversationId.trim()
      ? raw.conversationId.trim()
      : null;
  const wamid = typeof raw.wamid === 'string' && raw.wamid.trim() ? raw.wamid.trim() : null;
  const title =
    typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Afdila Inbox';
  const body =
    typeof raw.body === 'string' && raw.body.trim()
      ? raw.body.trim()
      : 'Pesan WhatsApp baru masuk';
  const tag =
    typeof raw.tag === 'string' && raw.tag.trim()
      ? raw.tag.trim()
      : `afdila-${wamid || conversationId || 'inbox'}`;
  const url =
    typeof raw.url === 'string' && raw.url.startsWith('/')
      ? raw.url
      : conversationId
        ? `/chats/${conversationId}`
        : '/chats';

  return { title, body, conversationId, wamid, tag, url };
}

sw.addEventListener('push', (rawEvent) => {
  const event = rawEvent as SWPushEvent;
  const payload = parsePushPayload(event);

  event.waitUntil(
    (async () => {
      const isTestPush = payload.tag.startsWith('afdila-test-');
      if (!isTestPush) {
        const windowClients = await sw.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        const hasFocusedVisibleClient = windowClients.some(
          (c) => c.visibilityState === 'visible' && c.focused === true
        );
        if (hasFocusedVisibleClient) {
          // Active foreground client already handles sound + in-app notification via Realtime
          return;
        }
      }

      await sw.registration.showNotification(payload.title, {
        body: payload.body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: payload.tag,
        renotify: true,
        data: {
          conversationId: payload.conversationId,
          wamid: payload.wamid,
          url: payload.url,
        },
      });
    })()
  );
});

sw.addEventListener('notificationclick', (rawEvent) => {
  const event = rawEvent as SWNotificationClickEvent;
  event.notification.close();

  const data = event.notification.data || {};
  const conversationId =
    typeof data.conversationId === 'string' && data.conversationId.trim()
      ? data.conversationId.trim()
      : null;
  const targetPath =
    typeof data.url === 'string' && data.url.startsWith('/')
      ? data.url
      : conversationId
        ? `/chats/${conversationId}`
        : '/chats';

  event.waitUntil(
    (async () => {
      const windowClients = await sw.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      const sameOriginClient = windowClients.find((c) => {
        try {
          return new URL(c.url).origin === sw.location.origin;
        } catch {
          return false;
        }
      });

      if (sameOriginClient) {
        await sameOriginClient.focus();
        sameOriginClient.postMessage({
          type: 'AFDILA_NAVIGATE',
          url: targetPath,
          conversationId,
        });
        return;
      }

      await sw.clients.openWindow(targetPath);
    })()
  );
});
