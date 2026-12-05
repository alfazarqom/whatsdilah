import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

/**
 * Non-destructive integration helper for existing `afdila-whatsapp-webhook` (v11).
 *
 * Call `enqueueInboundNotification(...)` ONLY inside `saveInbound()` after a NEW inbound
 * message row has been inserted (not on duplicate wamid, not on outbound, not on status events).
 *
 * Preserves existing Meta HMAC SHA-256 verification, WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN,
 * afdila_claim_webhook_event, afdila_apply_outbound_status, and afdila_finalize_outbound_message.
 */
export async function enqueueInboundNotification(params: {
  supabaseAdmin: SupabaseClient;
  messageId: string;
  conversationId: string;
  wamid: string;
  senderName: string;
  messageType: string;
  bodyPreview: string;
}): Promise<void> {
  const { supabaseAdmin, messageId, conversationId, wamid, senderName, messageType, bodyPreview } =
    params;

  if (!messageId || !conversationId || !wamid) {
    return;
  }

  const safeBody = bodyPreview?.trim() || `Mengirim ${messageType || 'pesan'}`;

  try {
    // 1. Durable outbox enqueue (idempotent via ON CONFLICT (wamid) DO NOTHING)
    const { data: outboxId } = await supabaseAdmin.rpc('afdila_enqueue_inbound_push', {
      p_message_id: messageId,
      p_conversation_id: conversationId,
      p_wamid: wamid,
      p_payload: {
        title: senderName || 'Afdila Inbox',
        body: safeBody.slice(0, 180),
        conversationId,
        wamid,
        messageType,
      },
    });

    if (!outboxId) {
      // Duplicate wamid already enqueued earlier; do not trigger duplicate push
      return;
    }

    // 2. Non-blocking trigger to afdila-push-sender (if push fails, outbox remains durable for retry)
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const internalSecret = Deno.env.get('AFDILA_PUSH_INTERNAL_SECRET') || serviceRoleKey;

    if (supabaseUrl && internalSecret) {
      await fetch(`${supabaseUrl}/functions/v1/afdila-push-sender`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-afdila-internal-secret': internalSecret,
        },
        body: JSON.stringify({ trigger: 'webhook_inbound', outbox_id: outboxId }),
      }).catch(() => {
        // Outbox job stays pending for scheduled/next retry without failing saveInbound()
      });
    }
  } catch {
    // Never let notification failure abort saveInbound() or Meta webhook 200 OK
  }
}
