# Afdila Supabase migration history reconciliation

## Remote migration history

The following nine historical Afdila migration versions exist in Supabase, but their matching SQL source files are absent from GitHub `main` and were not found in the repository commit history.

| Version | Migration |
|---|---|
| `20261205161343` | `create_afdila_whatsapp_inbox` |
| `20261205162603` | `afdila_public_read_insert_realtime` |
| `20261205165555` | `afdila_full_webhook_and_media_support` |
| `20261205165600` | `afdila_message_status_ordering` |
| `20261205165657` | `afdila_public_event_access_scope` |
| `20261205192707` | `afdila_align_messages_status_not_null` |
| `20261205193915` | `afdila_atomic_delivery_and_webhook_claim` |
| `20261205194017` | `afdila_atomic_outbound_status` |
| `20261205194031` | `afdila_allow_terminal_failed_status` |

The following three push migrations are present both in GitHub and the remote migration history:

- `20261205212255_afdila_web_push_notifications.sql`
- `20261205212542_afdila_secure_push_dispatch_secret.sql`
- `20261205212609_afdila_push_vault_project_url.sql`

## Live schema inventory (read-only catalog audit)

The live project currently contains seven Afdila tables:

- `afdila_conversations`
- `afdila_messages`
- `afdila_webhook_events`
- `afdila_notification_preferences`
- `afdila_push_subscriptions`
- `afdila_notification_outbox`
- `afdila_notification_deliveries`

The catalog audit also confirmed:

- RLS is enabled on all seven tables.
- Public `anon` / `authenticated` SELECT and INSERT policies exist on `afdila_conversations`, `afdila_messages`, and `afdila_webhook_events`.
- No public policies were found on the four notification/push tables.
- The `supabase_realtime` publication includes conversations, messages, and webhook events.
- Afdila indexes and foreign-key/check/unique constraints are present in the live schema.
- Eight public Afdila functions are present, covering webhook idempotency, outbound status, push outbox, dispatch, and secret validation.
- The inbound push trigger is attached to `afdila_messages`.

These are observations of the current live schema, not proof of the exact historical DDL or the order in which each object was introduced.

## Why the original nine migrations must not be guessed

The migration history table stores version/name metadata, not the original SQL body. The current catalog represents the final accumulated state; it cannot reliably reveal which exact DDL belonged to each historical migration or the intermediate schema between versions.

Do not create fabricated historical SQL files, empty placeholders, or guessed incremental DDL merely to make the local and remote version lists look aligned.

## Safe reconciliation plan

1. Search for an authoritative copy of the original nine SQL files: an operator's local project, CI artifact, deployment archive, or database backup containing migration source.
2. If original files cannot be recovered, create a separately named, reviewed **current-state baseline** from the live catalog. Keep it clearly distinguished from the missing historical migrations; do not claim it reproduces their original history.
3. Validate the baseline on a disposable Supabase project, including tables, defaults, constraints, indexes, RLS policies, grants, functions, triggers, extensions, and Realtime publication membership.
4. Decide and document a migration-history adoption strategy before any production repair. Do not use `supabase db push` until the local/remote history discrepancy has been explicitly reconciled and verified.
5. Keep future schema changes in timestamped SQL files committed to GitHub `main` before applying them to Supabase.

## Production safety

No schema changes were made during this audit. Do not run `supabase db push` against the production project while the nine historical SQL files remain unresolved.
