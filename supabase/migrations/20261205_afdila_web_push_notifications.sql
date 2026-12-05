-- Afdila WhatsApp Web Push & Notification Outbox Migration
-- Non-destructive: preserves existing afdila_conversations, afdila_messages, afdila_webhook_events,
-- existing RLS policies, and existing webhook RPCs.

CREATE TABLE IF NOT EXISTS public.afdila_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL UNIQUE,
  device_token_hash text NOT NULL,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  device_label text,
  platform text,
  user_agent text,
  is_active boolean NOT NULL DEFAULT true,
  failure_count integer NOT NULL DEFAULT 0 CHECK (failure_count >= 0),
  last_error text,
  last_success_at timestamptz,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_afdila_push_subscriptions_active
  ON public.afdila_push_subscriptions (is_active)
  WHERE is_active = true;

CREATE TABLE IF NOT EXISTS public.afdila_notification_preferences (
  device_id text PRIMARY KEY,
  push_enabled boolean NOT NULL DEFAULT true,
  sound_enabled boolean NOT NULL DEFAULT true,
  sound_preset text NOT NULL DEFAULT 'chime' CHECK (sound_preset IN ('chime', 'bell', 'pop')),
  message_preview_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.afdila_notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.afdila_messages(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.afdila_conversations(id) ON DELETE CASCADE,
  wamid text NOT NULL UNIQUE,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'skipped')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  next_retry_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_afdila_notification_outbox_due
  ON public.afdila_notification_outbox (status, next_retry_at)
  WHERE status IN ('pending', 'failed');

CREATE TABLE IF NOT EXISTS public.afdila_notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outbox_id uuid NOT NULL REFERENCES public.afdila_notification_outbox(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES public.afdila_push_subscriptions(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('sent', 'failed', 'gone')),
  http_status integer,
  error_message text,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outbox_id, subscription_id)
);

-- Enable strict RLS with no direct anon/authenticated writes
ALTER TABLE public.afdila_push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.afdila_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.afdila_notification_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.afdila_notification_deliveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.afdila_push_subscriptions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.afdila_notification_preferences FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.afdila_notification_outbox FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.afdila_notification_deliveries FROM PUBLIC, anon, authenticated;

GRANT ALL ON public.afdila_push_subscriptions TO service_role;
GRANT ALL ON public.afdila_notification_preferences TO service_role;
GRANT ALL ON public.afdila_notification_outbox TO service_role;
GRANT ALL ON public.afdila_notification_deliveries TO service_role;

-- Idempotent outbox enqueue RPC (called by afdila-whatsapp-webhook after saveInbound succeeds)
CREATE OR REPLACE FUNCTION public.afdila_enqueue_inbound_push(
  p_message_id uuid,
  p_conversation_id uuid,
  p_wamid text,
  p_payload jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_outbox_id uuid;
BEGIN
  INSERT INTO public.afdila_notification_outbox (
    message_id,
    conversation_id,
    wamid,
    payload,
    status,
    next_retry_at
  )
  VALUES (
    p_message_id,
    p_conversation_id,
    p_wamid,
    p_payload,
    'pending',
    now()
  )
  ON CONFLICT (wamid) DO NOTHING
  RETURNING id INTO v_outbox_id;

  RETURN v_outbox_id;
END;
$$;

REVOKE ALL ON FUNCTION public.afdila_enqueue_inbound_push(uuid, uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.afdila_enqueue_inbound_push(uuid, uuid, text, jsonb) TO service_role;

-- Atomic outbox claim RPC for afdila-push-sender
CREATE OR REPLACE FUNCTION public.afdila_claim_outbox_jobs(p_limit integer DEFAULT 20)
RETURNS SETOF public.afdila_notification_outbox
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH due AS (
    SELECT id
    FROM public.afdila_notification_outbox
    WHERE (
      status IN ('pending', 'failed')
      AND attempt_count < max_attempts
      AND next_retry_at <= now()
    ) OR (
      status = 'processing'
      AND locked_at < now() - interval '5 minutes'
      AND attempt_count < max_attempts
    )
    ORDER BY created_at ASC
    LIMIT GREATEST(1, LEAST(p_limit, 50))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.afdila_notification_outbox o
  SET
    status = 'processing',
    locked_at = now(),
    attempt_count = o.attempt_count + 1,
    updated_at = now()
  FROM due
  WHERE o.id = due.id
  RETURNING o.*;
END;
$$;

REVOKE ALL ON FUNCTION public.afdila_claim_outbox_jobs(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.afdila_claim_outbox_jobs(integer) TO service_role;
