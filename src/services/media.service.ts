import { supabase } from '@/src/lib/supabase';
import { normalizeAppError } from '@/src/lib/errors';
import { callDownloadMediaBinary } from '@/src/lib/whatsapp-api';
import type { AfdilaMessageRow } from '@/src/types/database.types';

export interface CachedMediaEntry {
  objectUrl: string;
  contentType: string;
  size: number;
}

const mediaMemoryCache = new Map<string, CachedMediaEntry>();
const pendingDownloads = new Map<string, Promise<CachedMediaEntry>>();

export async function fetchMediaMessagesPage(params: {
  page: number;
  pageSize?: number;
  conversationId?: string;
  mediaType?: 'all' | 'image' | 'video' | 'audio' | 'document' | 'sticker';
}): Promise<{ items: AfdilaMessageRow[]; nextPage: number | null }> {
  const pageSize = params.pageSize ?? 24;
  const from = params.page * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('afdila_messages')
    .select(
      'id, conversation_id, wamid, direction, message_type, body, status, sent_at, created_at, received_at, delivered_at, read_at, failed_at, media_id, mime_type, file_name, media_size, caption, interactive_data, context_message_id, error_code, error_message, raw_message, status_updated_at'
    )
    .not('media_id', 'is', null)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (params.conversationId) {
    query = query.eq('conversation_id', params.conversationId);
  }

  if (params.mediaType && params.mediaType !== 'all') {
    query = query.eq('message_type', params.mediaType);
  } else {
    query = query.in('message_type', ['image', 'video', 'audio', 'document', 'sticker']);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizeAppError(error, 'supabase_connection');
  }

  const items = (data ?? []) as AfdilaMessageRow[];
  return {
    items,
    nextPage: items.length === pageSize ? params.page + 1 : null,
  };
}

export async function resolveMediaObjectUrl(mediaId: string): Promise<CachedMediaEntry> {
  const existing = mediaMemoryCache.get(mediaId);
  if (existing) {
    return existing;
  }

  const inFlight = pendingDownloads.get(mediaId);
  if (inFlight) {
    return inFlight;
  }

  const downloadPromise = callDownloadMediaBinary(mediaId)
    .then(({ blob, contentType }) => {
      const objectUrl = URL.createObjectURL(blob);
      const entry: CachedMediaEntry = {
        objectUrl,
        contentType: contentType || blob.type || 'application/octet-stream',
        size: blob.size,
      };
      mediaMemoryCache.set(mediaId, entry);
      return entry;
    })
    .finally(() => {
      pendingDownloads.delete(mediaId);
    });

  pendingDownloads.set(mediaId, downloadPromise);
  return downloadPromise;
}

export async function downloadMediaToDisk(
  mediaId: string,
  suggestedName?: string | null
): Promise<void> {
  const entry = await resolveMediaObjectUrl(mediaId);
  const extFromMime = entry.contentType.split('/')[1]?.split(';')[0] || 'bin';
  const fileName = suggestedName?.trim() || `afdila-media-${mediaId.slice(0, 8)}.${extFromMime}`;
  const link = document.createElement('a');
  link.href = entry.objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
