import { supabase } from '@/src/lib/supabase';
import { AppError, normalizeAppError } from '@/src/lib/errors';
import { callSendMediaMultipart, callSendMessageJson } from '@/src/lib/whatsapp-api';
import type { AfdilaMessageRow } from '@/src/types/database.types';
import type {
  ContactCardData,
  LocationData,
  ReactionData,
  SendMessageResponse,
} from '@/src/types/message.types';

const MESSAGE_COLUMNS =
  'id, conversation_id, wamid, direction, message_type, body, status, sent_at, created_at, received_at, delivered_at, read_at, failed_at, media_id, mime_type, file_name, media_size, caption, interactive_data, context_message_id, error_code, error_message, raw_message, status_updated_at';

export async function fetchMessagesPage(params: {
  conversationId: string;
  beforeCreatedAt?: string | null;
  pageSize?: number;
}): Promise<{ items: AfdilaMessageRow[]; nextCursor: string | null }> {
  const pageSize = params.pageSize ?? 35;

  let query = supabase
    .from('afdila_messages')
    .select(MESSAGE_COLUMNS)
    .eq('conversation_id', params.conversationId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(pageSize);

  if (params.beforeCreatedAt) {
    query = query.lt('created_at', params.beforeCreatedAt);
  }

  const { data, error } = await query;
  if (error) {
    throw normalizeAppError(error, 'supabase_connection');
  }

  const descRows = (data ?? []) as AfdilaMessageRow[];
  const ascRows = [...descRows].reverse();
  const oldest = ascRows[0];

  return {
    items: ascRows,
    nextCursor: descRows.length === pageSize && oldest ? oldest.created_at : null,
  };
}

export async function sendTextMessage(
  to: string,
  body: string,
  previewUrl = false
): Promise<SendMessageResponse> {
  const trimmed = body.trim();
  if (!trimmed) {
    throw new AppError('edge_function', 'Isi pesan teks tidak boleh kosong.', 400);
  }
  return callSendMessageJson({
    to,
    type: 'text',
    text: {
      preview_url: previewUrl,
      body: trimmed,
    },
  });
}

export async function sendMediaMessage(params: {
  to: string;
  type: 'image' | 'video' | 'audio' | 'document' | 'sticker';
  file: File;
  caption?: string;
  filename?: string;
}): Promise<SendMessageResponse> {
  if (!params.file || params.file.size === 0) {
    throw new AppError('media_upload', 'File media tidak valid atau kosong.', 400);
  }
  return callSendMediaMultipart(params);
}

export async function sendLocationMessage(
  to: string,
  location: LocationData
): Promise<SendMessageResponse> {
  if (
    Number.isNaN(location.latitude) ||
    Number.isNaN(location.longitude) ||
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    throw new AppError(
      'edge_function',
      'Koordinat latitude (-90 s.d. 90) dan longitude (-180 s.d. 180) wajib valid.',
      400
    );
  }

  return callSendMessageJson({
    to,
    type: 'location',
    location: {
      latitude: location.latitude,
      longitude: location.longitude,
      ...(location.name?.trim() ? { name: location.name.trim() } : {}),
      ...(location.address?.trim() ? { address: location.address.trim() } : {}),
    },
  });
}

export async function sendContactsMessage(
  to: string,
  contacts: ContactCardData[]
): Promise<SendMessageResponse> {
  if (!contacts.length || !contacts[0].name.formatted_name.trim()) {
    throw new AppError('edge_function', 'Nama lengkap kontak wajib diisi.', 400);
  }
  const hasPhoneOrEmail =
    (contacts[0].phones && contacts[0].phones.some((p) => p.phone.trim())) ||
    (contacts[0].emails && contacts[0].emails.some((e) => e.email.trim()));
  if (!hasPhoneOrEmail) {
    throw new AppError(
      'edge_function',
      'Minimal satu nomor telepon atau email kontak wajib diisi.',
      400
    );
  }

  return callSendMessageJson({
    to,
    type: 'contacts',
    contacts,
  });
}

export async function sendReactionMessage(
  to: string,
  reaction: ReactionData
): Promise<SendMessageResponse> {
  if (!reaction.message_id.trim()) {
    throw new AppError(
      'edge_function',
      'Pesan target tidak memiliki WhatsApp Message ID (wamid) yang valid.',
      400
    );
  }
  return callSendMessageJson({
    to,
    type: 'reaction',
    reaction: {
      message_id: reaction.message_id.trim(),
      emoji: reaction.emoji,
    },
  });
}
