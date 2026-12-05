# Afdila Supabase migration history reconciliation

## Current status

The remote Supabase migration history contains these nine Afdila migrations, but matching SQL files were not found in the GitHub `main` tree or in the repository's commit history:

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

The push migration is now tracked in GitHub as `20261205212255_afdila_web_push_notifications.sql`, matching the version recorded by Supabase.

## Safety rule

Do **not** run `supabase db push` against this project until the nine historical SQL files have been recovered or a reviewed, reproducible baseline has been prepared. Creating empty placeholder files or guessing their DDL would make GitHub appear synchronized while breaking fresh-project reproducibility.

## Required follow-up

1. Reconstruct the nine historical migrations from an authoritative source or a complete schema snapshot.
2. Review table definitions, constraints, indexes, RLS policies, grants, functions, triggers, and Realtime publication membership against the live database.
3. Preserve the exact remote version identifiers and verify the migration history before any future `db push`.
4. Keep subsequent schema changes in timestamped SQL files committed to `main` before applying them to Supabase.
