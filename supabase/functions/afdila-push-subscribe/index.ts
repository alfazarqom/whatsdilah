import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const ALLOWED_PUSH_HOSTS = [
  'fcm.googleapis.com',
  'web.push.apple.com',
  'push.services.mozilla.com',
  'notify.windows.com',
];

function isAllowedPushEndpoint(value: string): boolean {
  try {
    const parsed = new URL(value);
    if (
      parsed.protocol !== 'https:' ||
      parsed.username ||
      parsed.password ||
      (parsed.port && parsed.port !== '443')
    ) return false;

    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_HOSTS.some((host) =>
      hostname === host || hostname.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

function isBase64Url(value: string, minLength: number, maxLength: number): boolean {
  return value.length >= minLength &&
    value.length <= maxLength &&
    /^[A-Za-z0-9_-]+$/.test(value);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') || '';
  if (req.method === 'GET') {
    return jsonResponse({
      configured: Boolean(vapidPublicKey),
      vapidPublicKey: vapidPublicKey || null,
    });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  const action = typeof body.action === 'string' ? body.action : '';
  if (action === 'config') {
    return jsonResponse({
      configured: Boolean(vapidPublicKey),
      vapidPublicKey: vapidPublicKey || null,
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Server configuration incomplete' }, 500);
  }

  const deviceId = typeof body.device_id === 'string' ? body.device_id.trim() : '';
  const deviceToken = typeof body.device_token === 'string' ? body.device_token.trim() : '';
  if (deviceId.length < 12 || deviceId.length > 128 || deviceToken.length < 24 || deviceToken.length > 256) {
    return jsonResponse({ error: 'Invalid device credentials' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const tokenHash = await sha256Hex(deviceToken);

  const { data: existingSub } = await admin
    .from('afdila_push_subscriptions')
    .select('id, device_id, device_token_hash, is_active')
    .eq('device_id', deviceId)
    .maybeSingle();

  if (existingSub && !constantTimeEqual(existingSub.device_token_hash, tokenHash)) {
    return jsonResponse({ error: 'Device ownership verification failed' }, 403);
  }

  if (action === 'subscribe') {
    const sub = body.subscription as Record<string, unknown> | undefined;
    const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint.trim() : '';
    const keys = sub?.keys as Record<string, unknown> | undefined;
    const p256dh = typeof keys?.p256dh === 'string' ? keys.p256dh.trim() : '';
    const auth = typeof keys?.auth === 'string' ? keys.auth.trim() : '';

    if (
      !isAllowedPushEndpoint(endpoint) ||
      !isBase64Url(p256dh, 80, 100) ||
      !isBase64Url(auth, 16, 32)
    ) {
      return jsonResponse({ error: 'Invalid PushSubscription keys or endpoint' }, 400);
    }

    const now = new Date().toISOString();
    const deviceLabel = typeof body.device_label === 'string' ? body.device_label.slice(0, 120) : null;
    const platform = typeof body.platform === 'string' ? body.platform.slice(0, 60) : null;
    const userAgent = typeof body.user_agent === 'string' ? body.user_agent.slice(0, 240) : null;

    // Deactivate any previous row sharing the same browser endpoint under another stale device_id
    await admin
      .from('afdila_push_subscriptions')
      .update({ is_active: false, updated_at: now })
      .eq('endpoint', endpoint)
      .neq('device_id', deviceId);

    const { data: saved, error: upsertErr } = await admin
      .from('afdila_push_subscriptions')
      .upsert(
        {
          device_id: deviceId,
          device_token_hash: tokenHash,
          endpoint,
          p256dh,
          auth,
          device_label: deviceLabel,
          platform,
          user_agent: userAgent,
          is_active: true,
          failure_count: 0,
          last_error: null,
          last_seen_at: now,
          updated_at: now,
        },
        { onConflict: 'device_id' }
      )
      .select('id, device_id, device_label, platform, is_active, last_seen_at, created_at')
      .single();

    if (upsertErr) {
      return jsonResponse({ error: 'Failed to store subscription' }, 500);
    }

    const prefs = body.preferences as Record<string, unknown> | undefined;
    await admin.from('afdila_notification_preferences').upsert(
      {
        device_id: deviceId,
        push_enabled: typeof prefs?.push_enabled === 'boolean' ? prefs.push_enabled : true,
        sound_enabled: typeof prefs?.sound_enabled === 'boolean' ? prefs.sound_enabled : true,
        sound_preset:
          prefs?.sound_preset === 'bell' || prefs?.sound_preset === 'pop'
            ? prefs.sound_preset
            : 'chime',
        message_preview_enabled:
          typeof prefs?.message_preview_enabled === 'boolean'
            ? prefs.message_preview_enabled
            : true,
        updated_at: now,
      },
      { onConflict: 'device_id' }
    );

    return jsonResponse({ success: true, device: saved });
  }

  if (action === 'unsubscribe') {
    if (!existingSub) {
      return jsonResponse({ success: true });
    }
    const now = new Date().toISOString();
    await admin
      .from('afdila_push_subscriptions')
      .update({ is_active: false, updated_at: now })
      .eq('device_id', deviceId);

    await admin
      .from('afdila_notification_preferences')
      .upsert({ device_id: deviceId, push_enabled: false, updated_at: now }, { onConflict: 'device_id' });

    return jsonResponse({ success: true });
  }

  if (action === 'update_preferences') {
    const now = new Date().toISOString();
    const prefs = body.preferences as Record<string, unknown> | undefined;
    const { data: savedPref, error: prefErr } = await admin
      .from('afdila_notification_preferences')
      .upsert(
        {
          device_id: deviceId,
          push_enabled: typeof prefs?.push_enabled === 'boolean' ? prefs.push_enabled : true,
          sound_enabled: typeof prefs?.sound_enabled === 'boolean' ? prefs.sound_enabled : true,
          sound_preset:
            prefs?.sound_preset === 'bell' || prefs?.sound_preset === 'pop'
              ? prefs.sound_preset
              : 'chime',
          message_preview_enabled:
            typeof prefs?.message_preview_enabled === 'boolean'
              ? prefs.message_preview_enabled
              : true,
          updated_at: now,
        },
        { onConflict: 'device_id' }
      )
      .select('device_id, push_enabled, sound_enabled, sound_preset, message_preview_enabled, updated_at')
      .single();

    if (prefErr) {
      return jsonResponse({ error: 'Failed to update preferences' }, 500);
    }
    return jsonResponse({ success: true, preferences: savedPref });
  }

  if (action === 'list_devices') {
    if (!existingSub) {
      return jsonResponse({ devices: [] });
    }
    const { data: rows, error: listErr } = await admin
      .from('afdila_push_subscriptions')
      .select('id, device_id, device_label, platform, is_active, last_seen_at, last_success_at, created_at')
      .eq('is_active', true)
      .order('last_seen_at', { ascending: false })
      .limit(20);

    if (listErr) {
      return jsonResponse({ error: 'Failed to load devices' }, 500);
    }

    const sanitized = (rows ?? []).map((r) => ({
      id: r.id,
      is_current: r.device_id === deviceId,
      device_label: r.device_label || 'Perangkat Web',
      platform: r.platform || 'Web',
      is_active: r.is_active,
      last_seen_at: r.last_seen_at,
      last_success_at: r.last_success_at,
      created_at: r.created_at,
    }));

    return jsonResponse({ devices: sanitized });
  }

  if (action === 'test_self') {
    if (!existingSub || !existingSub.is_active) {
      return jsonResponse({ error: 'Perangkat ini belum terdaftar aktif untuk Web Push' }, 400);
    }

    const internalSecret = Deno.env.get('AFDILA_PUSH_INTERNAL_SECRET') || serviceRoleKey;
    const senderUrl = `${supabaseUrl}/functions/v1/afdila-push-sender`;
    const res = await fetch(senderUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-afdila-internal-secret': internalSecret,
      },
      body: JSON.stringify({
        mode: 'test_device',
        device_id: deviceId,
      }),
    });

    const result = await res.json().catch(() => ({}));
    return jsonResponse(result, res.ok ? 200 : res.status);
  }

  return jsonResponse({ error: 'Unsupported action' }, 400);
});
