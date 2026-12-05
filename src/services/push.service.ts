import { EDGE_FUNCTIONS, SUPABASE_PUBLISHABLE_KEY } from '@/src/lib/supabase';
import type { SoundPreset } from '@/src/lib/audio';

export interface PushCapabilities {
  supported: boolean;
  reason?: string;
  isIOS: boolean;
  isStandalone: boolean;
  permission: NotificationPermission | 'unsupported';
}

export interface RegisteredPushDevice {
  id: string;
  is_current: boolean;
  device_label: string;
  platform: string;
  is_active: boolean;
  last_seen_at: string;
  last_success_at: string | null;
  created_at: string;
}

export interface DeviceNotificationPrefsPayload {
  push_enabled: boolean;
  sound_enabled: boolean;
  sound_preset: SoundPreset;
  message_preview_enabled: boolean;
}

export function getPushCapabilities(): PushCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      reason: 'Lingkungan browser tidak tersedia.',
      isIOS: false,
      isStandalone: false,
      permission: 'unsupported',
    };
  }

  const ua = navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;

  if (!('Notification' in window)) {
    return {
      supported: false,
      reason: 'Browser ini tidak mendukung Notification API.',
      isIOS,
      isStandalone,
      permission: 'unsupported',
    };
  }

  if (isIOS && !isStandalone) {
    return {
      supported: false,
      reason:
        'Di iOS/iPadOS 16.4+, Web Push hanya aktif setelah aplikasi dipasang ke Layar Utama (Add to Home Screen).',
      isIOS,
      isStandalone,
      permission: Notification.permission,
    };
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return {
      supported: false,
      reason: 'Browser ini belum mendukung Service Worker atau Push API.',
      isIOS,
      isStandalone,
      permission: Notification.permission,
    };
  }

  return {
    supported: true,
    isIOS,
    isStandalone,
    permission: Notification.permission,
  };
}

function getDeviceMetadata(): { device_label: string; platform: string; user_agent: string } {
  const ua = navigator.userAgent;
  let browser = 'Browser';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) browser = 'Chrome';
  else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) browser = 'Safari';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';

  let os = 'Web';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;

  return {
    device_label: `${browser} on ${os}${isStandalone ? ' (PWA)' : ''}`,
    platform: os,
    user_agent: ua.slice(0, 240),
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function callPushEndpoint<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch(EDGE_FUNCTIONS.PUSH_SUBSCRIBE, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (res.status === 404) {
    throw new Error(
      'Backend Edge Function afdila-push-subscribe belum di-deploy di project Supabase.'
    );
  }

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : `Gagal menghubungi layanan push (HTTP ${res.status}).`
    );
  }
  return data as T;
}

export async function fetchPushConfig(): Promise<{
  configured: boolean;
  vapidPublicKey: string | null;
  backendAvailable: boolean;
}> {
  const envKey = (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_VAPID_PUBLIC_KEY;

  try {
    const res = await fetch(EDGE_FUNCTIONS.PUSH_SUBSCRIBE, {
      method: 'GET',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    });
    if (res.status === 404) {
      return {
        configured: Boolean(envKey),
        vapidPublicKey: envKey || null,
        backendAvailable: false,
      };
    }
    const data = (await res.json().catch(() => ({}))) as {
      configured?: boolean;
      vapidPublicKey?: string | null;
    };
    const key = data.vapidPublicKey || envKey || null;
    return {
      configured: Boolean(key),
      vapidPublicKey: key,
      backendAvailable: true,
    };
  } catch {
    return {
      configured: Boolean(envKey),
      vapidPublicKey: envKey || null,
      backendAvailable: false,
    };
  }
}

export async function subscribeCurrentDevice(params: {
  deviceId: string;
  deviceToken: string;
  preferences: DeviceNotificationPrefsPayload;
}): Promise<{ subscribed: boolean }> {
  const caps = getPushCapabilities();
  if (!caps.supported) {
    throw new Error(caps.reason || 'Perangkat tidak mendukung Web Push.');
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    throw new Error('Izin notifikasi ditolak. Aktifkan izin notifikasi pada pengaturan browser.');
  }

  const config = await fetchPushConfig();
  if (!config.backendAvailable) {
    throw new Error(
      'Edge Function afdila-push-subscribe belum tersedia di Supabase. Jalankan migration & deploy Edge Function terlebih dahulu.'
    );
  }
  if (!config.vapidPublicKey) {
    throw new Error('VAPID_PUBLIC_KEY belum dikonfigurasi pada backend Supabase.');
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.vapidPublicKey),
    });
  }

  const subJson = subscription.toJSON();
  const meta = getDeviceMetadata();

  await callPushEndpoint({
    action: 'subscribe',
    device_id: params.deviceId,
    device_token: params.deviceToken,
    subscription: {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subJson.keys?.p256dh,
        auth: subJson.keys?.auth,
      },
    },
    device_label: meta.device_label,
    platform: meta.platform,
    user_agent: meta.user_agent,
    preferences: params.preferences,
  });

  return { subscribed: true };
}

export async function unsubscribeCurrentDevice(params: {
  deviceId: string;
  deviceToken: string;
}): Promise<void> {
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await existing.unsubscribe();
      }
    } catch {
      // ignore local SW unsubscribe failure
    }
  }

  try {
    await callPushEndpoint({
      action: 'unsubscribe',
      device_id: params.deviceId,
      device_token: params.deviceToken,
    });
  } catch {
    // Allow graceful local disable if backend push endpoint is not deployed yet
  }
}

export async function syncDevicePreferences(params: {
  deviceId: string;
  deviceToken: string;
  preferences: DeviceNotificationPrefsPayload;
}): Promise<void> {
  await callPushEndpoint({
    action: 'update_preferences',
    device_id: params.deviceId,
    device_token: params.deviceToken,
    preferences: params.preferences,
  });
}

export async function listRegisteredDevices(params: {
  deviceId: string;
  deviceToken: string;
}): Promise<RegisteredPushDevice[]> {
  const res = await callPushEndpoint<{ devices?: RegisteredPushDevice[] }>({
    action: 'list_devices',
    device_id: params.deviceId,
    device_token: params.deviceToken,
  });
  return res.devices ?? [];
}

export async function sendTestPushToSelf(params: {
  deviceId: string;
  deviceToken: string;
}): Promise<void> {
  await callPushEndpoint({
    action: 'test_self',
    device_id: params.deviceId,
    device_token: params.deviceToken,
  });
}
