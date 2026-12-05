# Afdila Web Push — Supabase setup

The push sender is invoked asynchronously by the inbound-message trigger and retried by the `afdila-push-outbox-drain` cron job.

## Required Vault entries

Create the project URL and sender credential in Supabase Vault. The project URL is public configuration; the sender credential must be a random secret shared only between the database and Edge Function.

1. Generate a unique random value locally (for example, `openssl rand -hex 32`).
2. Set the Edge Function secret `AFDILA_PUSH_INTERNAL_SECRET` to that value (Supabase Dashboard → Edge Functions → Secrets, or Supabase CLI).
3. Store the same value in Vault along with the project URL:

```sql
select vault.create_secret(
  'https://mvwflakurihhakdrlteg.supabase.co',
  'afdila_project_url'
);

select vault.create_secret(
  '<SAME_RANDOM_VALUE_AS_AFDILA_PUSH_INTERNAL_SECRET>',
  'afdila_push_sender_secret'
);
```

If either Vault entry is missing, the database trigger still commits the outbox row; the cron dispatcher logs a warning and retries on its next run after configuration is complete.

## Verification

- Confirm the trigger exists on `public.afdila_messages`.
- Confirm `afdila-push-outbox-drain` is active in `cron.job`.
- Insert a test inbound message only in a controlled test environment, then verify one outbox row per WAMID.
- Confirm the sender processes the outbox and respects each device's `message_preview_enabled` preference.
- Never rotate VAPID keys casually: existing browser subscriptions depend on the current key pair.
