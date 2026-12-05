import { supabase } from '@/src/lib/supabase';
import { normalizeAppError } from '@/src/lib/errors';
import type { AfdilaConversationRow } from '@/src/types/database.types';

const CONVERSATION_COLUMNS =
  'id, wa_id, display_name, last_message_preview, last_message_at, unread_count, created_at, updated_at';

export async function fetchConversationsPage(params: {
  page: number;
  pageSize?: number;
  search?: string;
}): Promise<{ items: AfdilaConversationRow[]; nextPage: number | null }> {
  const pageSize = params.pageSize ?? 30;
  const from = params.page * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('afdila_conversations')
    .select(CONVERSATION_COLUMNS)
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .order('updated_at', { ascending: false })
    .range(from, to);

  const trimmed = params.search?.trim();
  if (trimmed) {
    const safeTerm = trimmed.replace(/[%_,()]/g, '');
    if (safeTerm) {
      query = query.or(`display_name.ilike.%${safeTerm}%,wa_id.ilike.%${safeTerm}%`);
    }
  }

  const { data, error } = await query;
  if (error) {
    throw normalizeAppError(error, 'supabase_connection');
  }

  const items = (data ?? []) as AfdilaConversationRow[];
  return {
    items,
    nextPage: items.length === pageSize ? params.page + 1 : null,
  };
}

export async function fetchConversationById(
  conversationId: string
): Promise<AfdilaConversationRow | null> {
  const { data, error } = await supabase
    .from('afdila_conversations')
    .select(CONVERSATION_COLUMNS)
    .eq('id', conversationId)
    .maybeSingle();

  if (error) {
    throw normalizeAppError(error, 'supabase_connection');
  }
  return (data as AfdilaConversationRow | null) ?? null;
}

export async function checkBackendConnection(): Promise<{
  ok: boolean;
  conversationCount: number;
  latencyMs: number;
}> {
  const start = performance.now();
  const { count, error } = await supabase
    .from('afdila_conversations')
    .select('id', { count: 'exact', head: true });

  const latencyMs = Math.round(performance.now() - start);
  if (error) {
    throw normalizeAppError(error, 'supabase_connection');
  }
  return {
    ok: true,
    conversationCount: count ?? 0,
    latencyMs,
  };
}
