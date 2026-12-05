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


-- Inbound messages enqueue a durable push job in the same transaction.
-- Dispatch is asynchronous: an unavailable push sender never rolls back WhatsApp receipt.
CREATE OR REPLACE FUNCTION public.afdila_dispatch_push_outbox()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $$
DECLARE
  v_project_url text;
  v_sender_secret text;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'afdila_project_url'
  LIMIT 1;

  SELECT decrypted_secret INTO v_sender_secret
  FROM vault.decrypted_secrets
  WHERE name = 'afdila_push_sender_secret'
  LIMIT 1;

  IF COALESCE(v_project_url, '') = '' OR COALESCE(v_sender_secret, '') = '' THEN
    RAISE WARNING 'Afdila push dispatcher is not configured in Supabase Vault';
    RETURN false;
  END IF;

  PERFORM net.http_post(
    url := rtrim(v_project_url, '/') || '/functions/v1/afdila-push-sender',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-afdila-internal-secret', v_sender_secret
    ),
    body := jsonb_build_object('trigger', 'afdila_outbox_dispatch'),
    timeout_milliseconds := 5000
  );

  RETURN true;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Afdila push dispatch request could not be queued: %', SQLERRM;
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.afdila_dispatch_push_outbox() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.afdila_dispatch_push_outbox() TO service_role;

CREATE OR REPLACE FUNCTION public.afdila_enqueue_inbound_message_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_display_name text;
  v_wa_id text;
  v_preview text;
BEGIN
  IF NEW.direction <> 'inbound' OR NULLIF(btrim(NEW.wamid), '') IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT c.display_name, c.wa_id
    INTO v_display_name, v_wa_id
  FROM public.afdila_conversations c
  WHERE c.id = NEW.conversation_id;

  v_preview := COALESCE(
    NULLIF(btrim(NEW.body), ''),
    'Pesan ' || COALESCE(NULLIF(NEW.message_type, ''), 'baru') || ' diterima'
  );

  INSERT INTO public.afdila_notification_outbox (
    message_id,
    conversation_id,
    wamid,
    payload,
    status,
    next_retry_at
  )
  VALUES (
    NEW.id,
    NEW.conversation_id,
    NEW.wamid,
    jsonb_build_object(
      'title', COALESCE(NULLIF(btrim(v_display_name), ''), NULLIF(v_wa_id, ''), 'Afdila Inbox'),
      'body', left(v_preview, 180),
      'conversationId', NEW.conversation_id,
      'wamid', NEW.wamid,
      'messageType', NEW.message_type
    ),
    'pending',
    now()
  )
  ON CONFLICT (wamid) DO NOTHING;

  -- pg_net queues the HTTP request asynchronously; any dispatch issue leaves the outbox intact.
  PERFORM public.afdila_dispatch_push_outbox();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.afdila_enqueue_inbound_message_push() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_afdila_enqueue_inbound_message_push ON public.afdila_messages;
CREATE TRIGGER trg_afdila_enqueue_inbound_message_push
AFTER INSERT ON public.afdila_messages
FOR EACH ROW
WHEN (NEW.direction = 'inbound' AND NEW.wamid IS NOT NULL)
EXECUTE FUNCTION public.afdila_enqueue_inbound_message_push();

-- pg_cron is the retry safety net; the job is harmless until Vault credentials are configured.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'afdila-push-outbox-drain'
  ) THEN
    PERFORM cron.schedule(
      'afdila-push-outbox-drain',
      '* * * * *',
      'SELECT public.afdila_dispatch_push_outbox();'
    );
  END IF;
END;
$$;
