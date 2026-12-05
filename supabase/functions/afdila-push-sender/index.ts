import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-afdila-internal-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function importVapidKeys(publicKeyB64: string, privateKeyB64: string): Promise<CryptoKey> {
  const pub = base64UrlToUint8Array(publicKeyB64);
  if (pub.length !== 65 || pub[0] !== 0x04) {
    throw new Error('VAPID_PUBLIC_KEY must be an uncompressed P-256 point (65 bytes)');
  }
  const x = uint8ArrayToBase64Url(pub.slice(1, 33));
  const y = uint8ArrayToBase64Url(pub.slice(33, 65));

  return crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d: privateKeyB64,
      ext: true,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
}

async function createVapidAuthHeader(
  endpoint: string,
  subject: string,
  publicKeyB64: string,
  signingKey: CryptoKey
): Promise<string> {
  const url = new URL(endpoint);
  const aud = `${url.protocol}//${url.host}`;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;

  const headerB64 = uint8ArrayToBase64Url(
    new TextEncoder().encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
  );
  const claimsB64 = uint8ArrayToBase64Url(
    new TextEncoder().encode(JSON.stringify({ aud, exp, sub: subject }))
  );
  const unsigned = new TextEncoder().encode(`${headerB64}.${claimsB64}`);
  const sig = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signingKey, unsigned)
  );
  const jwt = `${headerB64}.${claimsB64}.${uint8ArrayToBase64Url(sig)}`;
  return `vapid t=${jwt}, k=${publicKeyB64}`;
}

async function hmacSha256(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, data));
}

async function hkdfExpand(
  salt: Uint8Array,
  ikm: Uint8Array,
  info: Uint8Array,
  length: number
): Promise<Uint8Array> {
  const prk = await hmacSha256(salt, ikm);
  const okm = await hmacSha256(prk, concatBytes(info, new Uint8Array([1])));
  return okm.slice(0, length);
}

/**
 * RFC 8291 Web Push payload encryption (aes128gcm)
 */
async function encryptWebPushPayload(
  plaintext: string,
  clientPublicKeyB64: string,
  clientAuthB64: string
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlToUint8Array(clientPublicKeyB64);
  const authSecret = base64UrlToUint8Array(clientAuthB64);
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const asPublicBytes = new Uint8Array(
    await crypto.subtle.exportKey('raw', asKeyPair.publicKey)
  );
  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      asKeyPair.privateKey,
      256
    )
  );

  const keyInfo = concatBytes(
    new TextEncoder().encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes
  );
  const ikm = await hkdfExpand(authSecret, sharedSecret, keyInfo, 32);

  const cek = await hkdfExpand(
    salt,
    ikm,
    new TextEncoder().encode('Content-Encoding: aes128gcm\0'),
    16
  );
  const nonce = await hkdfExpand(
    salt,
    ikm,
    new TextEncoder().encode('Content-Encoding: nonce\0'),
    12
  );

  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const paddedPlaintext = concatBytes(
    new TextEncoder().encode(plaintext),
    new Uint8Array([2]) // RFC 8188 last-record delimiter
  );

  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, paddedPlaintext)
  );

  // Header: salt (16) + rs (4 bytes big-endian 4096) + idlen (1 byte = 65) + keyid (65)
  const header = new Uint8Array(16 + 4 + 1 + asPublicBytes.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096, false);
  header[20] = asPublicBytes.length;
  header.set(asPublicBytes, 21);

  return concatBytes(header, ciphertext);
}

async function sendWebPush(params: {
  endpoint: string;
  p256dh: string;
  auth: string;
  payload: string;
  vapidPublicKey: string;
  vapidSubject: string;
  signingKey: CryptoKey;
}): Promise<{ ok: boolean; status: number; error?: string }> {
  const encrypted = await encryptWebPushPayload(params.payload, params.p256dh, params.auth);
  const authHeader = await createVapidAuthHeader(
    params.endpoint,
    params.vapidSubject,
    params.vapidPublicKey,
    params.signingKey
  );

  const res = await fetch(params.endpoint, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      TTL: '86400',
      Urgency: 'high',
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
    },
    body: encrypted,
  });

  if (res.ok) {
    return { ok: true, status: res.status };
  }
  const errText = await res.text().catch(() => '');
  return {
    ok: false,
    status: res.status,
    error: errText.slice(0, 200) || `Push HTTP ${res.status}`,
  };
}

function nextBackoffIso(attemptCount: number): string {
  const seconds = Math.min(3600, Math.pow(2, attemptCount) * 15);
  return new Date(Date.now() + seconds * 1000).toISOString();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const internalSecret = Deno.env.get('AFDILA_PUSH_INTERNAL_SECRET') || serviceRoleKey;
  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') || '';
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') || '';
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:notifications@afdila.app';

  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    return jsonResponse({ error: 'Push sender secrets are not configured' }, 500);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const providedSecret = req.headers.get('x-afdila-internal-secret') || '';
  const authBearer = (req.headers.get('authorization') || '').replace(/^Bearer\\s+/i, '');
  let vaultAuthorized = false;

  if (providedSecret) {
    const { data: validSecret, error: validationError } = await admin.rpc(
      'afdila_validate_push_dispatch_secret',
      { p_secret: providedSecret }
    );
    vaultAuthorized = !validationError && validSecret === true;
  }

  const authorized =
    vaultAuthorized ||
    (internalSecret && providedSecret === internalSecret) ||
    (serviceRoleKey && authBearer === serviceRoleKey);

  if (!authorized) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const signingKey = await importVapidKeys(vapidPublicKey, vapidPrivateKey);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  // Direct self-test mode triggered securely from afdila-push-subscribe
  if (body.mode === 'test_device' && typeof body.device_id === 'string') {
    const { data: sub } = await admin
      .from('afdila_push_subscriptions')
      .select('id, endpoint, p256dh, auth, is_active')
      .eq('device_id', body.device_id)
      .eq('is_active', true)
      .maybeSingle();

    if (!sub) {
      return jsonResponse({ error: 'Active subscription not found' }, 404);
    }

    const pushPayload = JSON.stringify({
      title: 'Afdila Inbox — Uji Notifikasi',
      body: 'Notifikasi Web Push berhasil terhubung ke perangkat ini.',
      conversationId: null,
      wamid: `test-${Date.now()}`,
      tag: `afdila-test-${body.device_id}`,
      url: '/chats',
    });

    const result = await sendWebPush({
      endpoint: sub.endpoint,
      p256dh: sub.p256dh,
      auth: sub.auth,
      payload: pushPayload,
      vapidPublicKey,
      vapidSubject,
      signingKey,
    });

    if (result.status === 404 || result.status === 410) {
      await admin
        .from('afdila_push_subscriptions')
        .update({ is_active: false, last_error: result.error, updated_at: new Date().toISOString() })
        .eq('id', sub.id);
    }

    return jsonResponse({ success: result.ok, status: result.status, error: result.error }, result.ok ? 200 : 502);
  }

  // Standard durable outbox drain
  const { data: jobs, error: claimErr } = await admin.rpc('afdila_claim_outbox_jobs', { p_limit: 20 });
  if (claimErr) {
    return jsonResponse({ error: 'Failed to claim outbox jobs' }, 500);
  }

  if (!jobs || jobs.length === 0) {
    return jsonResponse({ processed: 0 });
  }

  const { data: subscriptions } = await admin
    .from('afdila_push_subscriptions')
    .select('id, device_id, endpoint, p256dh, auth, failure_count')
    .eq('is_active', true);

  const { data: prefsRows } = await admin
    .from('afdila_notification_preferences')
    .select('device_id, push_enabled, message_preview_enabled');

  const prefMap = new Map(
    (prefsRows ?? []).map((p) => [p.device_id, p])
  );

  let processedCount = 0;

  for (const job of jobs) {
    processedCount++;
    const activeSubs = (subscriptions ?? []).filter((sub) => {
      const pref = prefMap.get(sub.device_id);
      return pref ? pref.push_enabled !== false : true;
    });

    if (activeSubs.length === 0) {
      await admin
        .from('afdila_notification_outbox')
        .update({ status: 'skipped', updated_at: new Date().toISOString() })
        .eq('id', job.id);
      continue;
    }

    const { data: priorDeliveries } = await admin
      .from('afdila_notification_deliveries')
      .select('subscription_id, status')
      .eq('outbox_id', job.id);

    const alreadyDoneIds = new Set(
      (priorDeliveries ?? [])
        .filter((d) => d.status === 'sent' || d.status === 'gone')
        .map((d) => d.subscription_id)
    );

    const pendingSubs = activeSubs.filter((s) => !alreadyDoneIds.has(s.id));
    if (pendingSubs.length === 0) {
      await admin
        .from('afdila_notification_outbox')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.id);
      continue;
    }

    let anySuccess = false;
    let anyTransientFailure = false;
    let lastErrorText: string | null = null;
    const rawPayload = (job.payload || {}) as Record<string, unknown>;

    for (const sub of pendingSubs) {
      const pref = prefMap.get(sub.device_id);
      const allowPreview = pref ? pref.message_preview_enabled !== false : true;
      const bodyPreview = allowPreview
        ? String(rawPayload.body || 'Pesan WhatsApp baru')
        : 'Pesan baru diterima';

      const devicePayload = JSON.stringify({
        title: String(rawPayload.title || 'Afdila Inbox'),
        body: bodyPreview,
        conversationId: rawPayload.conversationId || job.conversation_id,
        wamid: rawPayload.wamid || job.wamid,
        tag: `afdila-${rawPayload.wamid || job.wamid}`,
        url: `/chats/${rawPayload.conversationId || job.conversation_id}`,
      });

      try {
        const res = await sendWebPush({
          endpoint: sub.endpoint,
          p256dh: sub.p256dh,
          auth: sub.auth,
          payload: devicePayload,
          vapidPublicKey,
          vapidSubject,
          signingKey,
        });

        const now = new Date().toISOString();
        if (res.ok) {
          anySuccess = true;
          await admin.from('afdila_notification_deliveries').upsert(
            {
              outbox_id: job.id,
              subscription_id: sub.id,
              status: 'sent',
              http_status: res.status,
              error_message: null,
              attempted_at: now,
            },
            { onConflict: 'outbox_id,subscription_id' }
          );
          await admin
            .from('afdila_push_subscriptions')
            .update({
              failure_count: 0,
              last_error: null,
              last_success_at: now,
              updated_at: now,
            })
            .eq('id', sub.id);
        } else if (res.status === 404 || res.status === 410) {
          await admin.from('afdila_notification_deliveries').upsert(
            {
              outbox_id: job.id,
              subscription_id: sub.id,
              status: 'gone',
              http_status: res.status,
              error_message: res.error || 'Subscription expired',
              attempted_at: now,
            },
            { onConflict: 'outbox_id,subscription_id' }
          );
          await admin
            .from('afdila_push_subscriptions')
            .update({
              is_active: false,
              last_error: res.error || `HTTP ${res.status}`,
              updated_at: now,
            })
            .eq('id', sub.id);
        } else {
          anyTransientFailure = true;
          lastErrorText = res.error || `HTTP ${res.status}`;
          await admin.from('afdila_notification_deliveries').upsert(
            {
              outbox_id: job.id,
              subscription_id: sub.id,
              status: 'failed',
              http_status: res.status,
              error_message: lastErrorText,
              attempted_at: now,
            },
            { onConflict: 'outbox_id,subscription_id' }
          );
          await admin
            .from('afdila_push_subscriptions')
            .update({
              failure_count: (sub.failure_count || 0) + 1,
              last_error: lastErrorText,
              updated_at: now,
            })
            .eq('id', sub.id);
        }
      } catch (err) {
        anyTransientFailure = true;
        lastErrorText = err instanceof Error ? err.message.slice(0, 200) : 'Push send exception';
        await admin.from('afdila_notification_deliveries').upsert(
          {
            outbox_id: job.id,
            subscription_id: sub.id,
            status: 'failed',
            http_status: null,
            error_message: lastErrorText,
            attempted_at: new Date().toISOString(),
          },
          { onConflict: 'outbox_id,subscription_id' }
        );
      }
    }

    const now = new Date().toISOString();
    if (!anyTransientFailure) {
      await admin
        .from('afdila_notification_outbox')
        .update({
          status: anySuccess ? 'sent' : 'skipped',
          sent_at: anySuccess ? now : null,
          last_error: null,
          updated_at: now,
        })
        .eq('id', job.id);
    } else {
      await admin
        .from('afdila_notification_outbox')
        .update({
          status: 'failed',
          next_retry_at: nextBackoffIso(job.attempt_count || 1),
          last_error: lastErrorText,
          updated_at: now,
        })
        .eq('id', job.id);
    }
  }

  return jsonResponse({ processed: processedCount });
});
