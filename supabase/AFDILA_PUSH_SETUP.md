# Afdila Web Push — Supabase setup

The push sender is invoked asynchronously by the inbound-message trigger and retried by the `afdila-push-outbox-drain` cron job.

## Private dispatcher credentials

The timestamped migrations create both required Vault entries automatically:

- `afdila_project_url`: the Supabase project URL.
- `afdila_push_sender_secret`: a cryptographically random 256-bit token generated inside Postgres and stored only in Supabase Vault.

The sender validates the token against Vault through the restricted `afdila_validate_push_dispatch_secret` RPC using its server-side service-role client. No additional Edge Function secret or manually copied token is required. The token is never returned to the client or committed to GitHub.

## Verification

- Confirm the trigger exists on `public.afdila_messages`.
- Confirm `afdila-push-outbox-drain` is active in `cron.job`.
- Confirm both Vault secret names exist (do not query or print decrypted values).
- Insert a test inbound message only in a controlled test environment, then verify one outbox row per WAMID.
- Confirm the sender processes the outbox and respects each device's `message_preview_enabled` preference.
- Never rotate VAPID keys casually: existing browser subscriptions depend on the current key pair.
