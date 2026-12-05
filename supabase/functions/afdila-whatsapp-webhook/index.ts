import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-hub-signature-256",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getSecretKey(): string | null {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      if (keys.default) return keys.default;
    } catch { /* use legacy key below */ }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? null;
}

async function rest(path: string, init: RequestInit = {}) {
  const url = Deno.env.get("SUPABASE_URL");
  const key = getSecretKey();
  if (!url || !key) throw new Error("Supabase server credentials are not configured");
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers ?? {}),
    },
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Database request failed (${response.status}): ${body.slice(0, 500)}`);
  return body ? JSON.parse(body) : null;
}


async function verifyMetaSignature(rawBody: string, signatureHeader: string | null): Promise<boolean> {
  const appSecret = Deno.env.get("WHATSAPP_APP_SECRET");
  if (!appSecret || !signatureHeader) return false;
  const match = /^sha256=([0-9a-f]{64})$/i.exec(signatureHeader.trim());
  if (!match) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(rawBody)),
  );
  const expected = [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const received = match[1].toLowerCase();

  // Constant-time comparison for equal-length hexadecimal digests.
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  }
  return difference === 0;
}

async function sha256(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function isoFromSeconds(value: unknown): string | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : null;
}

function mediaObject(message: Record<string, unknown>, type: string): Record<string, unknown> | null {
  const candidate = message[type];
  return candidate && typeof candidate === "object" ? candidate as Record<string, unknown> : null;
}

function preview(message: Record<string, unknown>, type: string): string {
  if (type === "text") return String((message.text as Record<string, unknown> | undefined)?.body ?? "");
  if (type === "button") return String((message.button as Record<string, unknown> | undefined)?.text ?? "[button reply]");
  if (type === "interactive") {
    const data = message.interactive as Record<string, unknown> | undefined;
    const button = data?.button_reply as Record<string, unknown> | undefined;
    const list = data?.list_reply as Record<string, unknown> | undefined;
    const nfm = data?.nfm_reply as Record<string, unknown> | undefined;
    if (button?.title || list?.title) return String(button?.title ?? list?.title);
    if (nfm?.body) return String(nfm.body);
    if (nfm?.response_json !== undefined) {
      const response = nfm.response_json;
      if (typeof response === "string") return "[flow response] " + response.slice(0, 400);
      return "[flow response] " + JSON.stringify(response).slice(0, 400);
    }
    return "[interactive reply]";
  }
  if (type === "location") return "[location shared]";
  if (type === "contacts") return "[contact]";
  if (type === "reaction") return String((message.reaction as Record<string, unknown> | undefined)?.emoji ?? "[reaction]");
  if (type === "order") return "[order]";
  return `[${type} message]`;
}

async function saveInbound(value: Record<string, unknown>) {
  const contacts = Array.isArray(value.contacts) ? value.contacts as Record<string, unknown>[] : [];
  const messages = Array.isArray(value.messages) ? value.messages as Record<string, unknown>[] : [];

  for (const message of messages) {
    const waId = String(message.from ?? "");
    const wamid = String(message.id ?? "");
    const type = String(message.type ?? "unknown");
    if (!waId || !wamid) continue;

    const existing = await rest(`afdila_messages?select=id&wamid=eq.${encodeURIComponent(wamid)}&limit=1`);
    if (Array.isArray(existing) && existing.length) continue;

    const contact = contacts.find((item) => String(item.wa_id ?? "") === waId);
    const profile = contact?.profile as Record<string, unknown> | undefined;
    const media = mediaObject(message, type);
    const context = message.context as Record<string, unknown> | undefined;
    // Preserve structured interactive replies, native Flow responses, and
    // shared location coordinates in the existing JSONB field.
    const interactive = type === "interactive"
      ? message.interactive
      : type === "button"
      ? message.button
      : type === "location"
      ? message.location
      : null;
    const messageAt = isoFromSeconds(message.timestamp) ?? new Date().toISOString();
    const body = preview(message, type);

    const found = await rest(`afdila_conversations?select=id,unread_count&wa_id=eq.${encodeURIComponent(waId)}&limit=1`);
    let conversationId: string;
    if (Array.isArray(found) && found.length) {
      conversationId = String(found[0].id);
      await rest(`afdila_conversations?id=eq.${encodeURIComponent(conversationId)}`, {
        method: "PATCH",
        body: JSON.stringify({
          display_name: profile?.name ? String(profile.name) : undefined,
          last_message_preview: body.slice(0, 500),
          last_message_at: messageAt,
          unread_count: Number(found[0].unread_count ?? 0) + 1,
          updated_at: new Date().toISOString(),
        }),
      });
    } else {
      const inserted = await rest("afdila_conversations", {
        method: "POST",
        body: JSON.stringify({
          wa_id: waId,
          display_name: profile?.name ? String(profile.name) : null,
          last_message_preview: body.slice(0, 500),
          last_message_at: messageAt,
          unread_count: 1,
        }),
      });
      if (!Array.isArray(inserted) || !inserted[0]?.id) throw new Error("Could not create conversation");
      conversationId = String(inserted[0].id);
    }

    await rest("afdila_messages", {
      method: "POST",
      body: JSON.stringify({
        conversation_id: conversationId,
        wamid,
        direction: "inbound",
        message_type: type,
        body,
        status: "received",
        sent_at: messageAt,
        received_at: messageAt,
        media_id: media?.id ? String(media.id) : null,
        mime_type: media?.mime_type ? String(media.mime_type) : null,
        file_name: media?.filename ? String(media.filename) : null,
        media_size: media?.file_size ? Number(media.file_size) : null,
        caption: media?.caption ? String(media.caption) : null,
        interactive_data: interactive,
        context_message_id: context?.id ? String(context.id) : null,
        raw_message: message,
      }),
    });
  }
}

async function updateStatuses(value: Record<string, unknown>) {
  const statuses = Array.isArray(value.statuses)
    ? value.statuses as Record<string, unknown>[]
    : [];

  const rank: Record<string, number> = {
    pending: -1,
    accepted: 0,
    failed: 0,
    sent: 1,
    delivered: 2,
    read: 3,
  };

  const ordered = [...statuses].sort((a, b) => {
    const aTime = Number(a.timestamp ?? 0);
    const bTime = Number(b.timestamp ?? 0);
    if (aTime !== bTime) return aTime - bTime;
    return (rank[String(a.status ?? "")] ?? -1) - (rank[String(b.status ?? "")] ?? -1);
  });

  for (const item of ordered) {
    const wamid = String(item.id ?? "");
    const status = String(item.status ?? "");
    if (!wamid || !(status in rank) || status === "pending") continue;

    const eventAt = isoFromSeconds(item.timestamp) ?? new Date().toISOString();
    const encodedWamid = encodeURIComponent(wamid);
    let found = false;

    // A status receipt may arrive before the send function has stored its WAMID.
    for (let attempt = 0; attempt < 25; attempt++) {
      const rows = await rest(
        `afdila_messages?select=id&wamid=eq.${encodedWamid}&direction=eq.outbound&limit=1`,
      );
      if (Array.isArray(rows) && rows.length) {
        found = true;
        break;
      }
      if (attempt < 24) await new Promise((resolve) => setTimeout(resolve, 100));
    }

    if (!found) {
      throw new Error(`Outbound message row not found for status webhook WAMID after retry: ${wamid}`);
    }

    const errors = Array.isArray(item.errors)
      ? item.errors as Record<string, unknown>[]
      : [];
    const firstError = errors[0];

    // Postgres performs the rank check and timestamp update in one atomic UPDATE,
    // preventing concurrent sent/delivered/read receipts from moving status backwards.
    await rest("rpc/afdila_apply_outbound_status", {
      method: "POST",
      body: JSON.stringify({
        p_wamid: wamid,
        p_status: status,
        p_event_at: eventAt,
        p_error_code: firstError?.code === undefined ? null : String(firstError.code),
        p_error_message: firstError
          ? String(firstError.title ?? firstError.message ?? "").slice(0, 1000)
          : null,
      }),
    });
  }
}

async function processChange(entry: Record<string, unknown>, change: Record<string, unknown>, originalObject: unknown) {
  const field = String(change.field ?? "unknown");
  const value = (change.value && typeof change.value === "object")
    ? change.value as Record<string, unknown>
    : {};
  const eventPayload = {
    object: originalObject,
    entry_id: entry.id ?? null,
    entry_time: entry.time ?? null,
    change,
  };
  const eventKey = await sha256(eventPayload);
  const metadata = value.metadata as Record<string, unknown> | undefined;
  const eventTimestamp = isoFromSeconds(entry.time) ?? isoFromSeconds(value.timestamp);

  const inserted = await rest("afdila_webhook_events?on_conflict=event_key", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({
      event_key: eventKey,
      waba_id: entry.id ? String(entry.id) : null,
      phone_number_id: metadata?.phone_number_id ? String(metadata.phone_number_id) : null,
      event_field: field,
      event_timestamp: eventTimestamp,
      payload: eventPayload,
      processing_status: "received",
    }),
  });

  let eventId = Array.isArray(inserted) && inserted[0]?.id ? String(inserted[0].id) : "";
  if (!eventId) {
    const prior = await rest(`afdila_webhook_events?select=id,processing_status&event_key=eq.${eventKey}&limit=1`);
    if (!Array.isArray(prior) || !prior.length) throw new Error("Could not retrieve webhook event record");
    eventId = String(prior[0].id);
    if (prior[0].processing_status === "processed" || prior[0].processing_status === "ignored") return;
  }

  const claimed = await rest("rpc/afdila_claim_webhook_event", {
    method: "POST",
    body: JSON.stringify({ p_event_id: eventId }),
  });
  if (claimed !== true) return;

  try {
    if (field === "messages") {
      await saveInbound(value);
      await updateStatuses(value);
    }
    await rest(`afdila_webhook_events?id=eq.${encodeURIComponent(eventId)}`, {
      method: "PATCH",
      body: JSON.stringify({
        processing_status: "processed",
        processed_at: new Date().toISOString(),
        processing_started_at: null,
      }),
    });
  } catch (error) {
    await rest(`afdila_webhook_events?id=eq.${encodeURIComponent(eventId)}`, {
      method: "PATCH",
      body: JSON.stringify({
        processing_status: "failed",
        error_message: error instanceof Error ? error.message.slice(0, 1000) : String(error).slice(0, 1000),
        processing_started_at: null,
      }),
    });
    throw error;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const verifyToken = Deno.env.get("WHATSAPP_VERIFY_TOKEN");

  if (req.method === "GET") {
    if (!verifyToken) return json({ error: "Webhook verify token is not configured" }, 500);
    const url = new URL(req.url);
    if (
      url.searchParams.get("hub.mode") === "subscribe" &&
      url.searchParams.get("hub.verify_token") === verifyToken &&
      url.searchParams.has("hub.challenge")
    ) {
      return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200, headers: corsHeaders });
    }
    return json({ error: "Webhook verification failed" }, 403);
  }

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const rawBody = await req.text();
  const appSecret = Deno.env.get("WHATSAPP_APP_SECRET");
  if (!appSecret) return json({ error: "Webhook signature secret is not configured" }, 503);

  const signatureValid = await verifyMetaSignature(
    rawBody,
    req.headers.get("X-Hub-Signature-256"),
  );
  if (!signatureValid) return json({ error: "Invalid webhook signature" }, 401);

  try {
    const payload = JSON.parse(rawBody);
    if (payload?.object !== "whatsapp_business_account") return json({ received: true, ignored: true });
    const entries = Array.isArray(payload.entry) ? payload.entry as Record<string, unknown>[] : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry.changes) ? entry.changes as Record<string, unknown>[] : [];
      for (const change of changes) {
        await processChange(entry, change, payload.object);
      }
    }
    return json({ received: true });
  } catch (error) {
    console.error("Afdila webhook error:", error instanceof Error ? error.message : String(error));
    return json({ error: "Webhook processing failed" }, 500);
  }
});
