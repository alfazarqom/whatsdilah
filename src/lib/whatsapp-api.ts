import { EDGE_FUNCTIONS, SUPABASE_PUBLISHABLE_KEY } from './supabase';
import { AppError, normalizeAppError, parseEdgeErrorPayload } from './errors';
import { isValidInternationalWaPhone, normalizeWaPhone } from './utils';
import type { SendMessageResponse } from '@/src/types/message.types';

const DEFAULT_TIMEOUT_MS = 30000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new AppError(
      'offline',
      'Perangkat sedang offline. Pesan tidak dapat dikirim saat tidak ada koneksi internet.'
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown> | null> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function callSendMessageJson(
  payload: Record<string, unknown>
): Promise<SendMessageResponse> {
  const toRaw = typeof payload.to === 'string' ? payload.to : '';
  if (!isValidInternationalWaPhone(toRaw)) {
    throw new AppError(
      'invalid_phone',
      'Nomor WhatsApp tujuan harus format internasional 8–15 digit (contoh: 6281234567890).',
      400
    );
  }

  const normalizedPayload = {
    ...payload,
    to: normalizeWaPhone(toRaw),
  };

  try {
    const res = await fetchWithTimeout(EDGE_FUNCTIONS.SEND_MESSAGE, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(normalizedPayload),
    });

    const data = await parseJsonSafe(res);
    if (!res.ok || data?.success === false) {
      throw parseEdgeErrorPayload(res.status, data, 'Gagal mengirim pesan melalui afdila-send-message.');
    }

    return (data ?? { success: true }) as unknown as SendMessageResponse;
  } catch (err) {
    throw normalizeAppError(err, 'edge_function');
  }
}

export async function callSendMediaMultipart(params: {
  to: string;
  type: 'image' | 'video' | 'audio' | 'document' | 'sticker';
  file: File;
  caption?: string;
  filename?: string;
}): Promise<SendMessageResponse> {
  if (!isValidInternationalWaPhone(params.to)) {
    throw new AppError(
      'invalid_phone',
      'Nomor WhatsApp tujuan harus format internasional 8–15 digit.',
      400
    );
  }

  const formData = new FormData();
  formData.append('to', normalizeWaPhone(params.to));
  formData.append('type', params.type);
  formData.append('file', params.file);
  if (params.caption?.trim()) {
    formData.append('caption', params.caption.trim());
  }
  if (params.filename?.trim()) {
    formData.append('filename', params.filename.trim());
  } else if (params.file.name) {
    formData.append('filename', params.file.name);
  }

  try {
    const res = await fetchWithTimeout(
      EDGE_FUNCTIONS.SEND_MESSAGE,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
        },
        body: formData,
      },
      60000
    );

    const data = await parseJsonSafe(res);
    if (!res.ok || data?.success === false) {
      throw parseEdgeErrorPayload(res.status, data, 'Gagal mengunggah dan mengirim media.');
    }

    return (data ?? { success: true }) as unknown as SendMessageResponse;
  } catch (err) {
    throw normalizeAppError(err, 'media_upload');
  }
}

export async function callDownloadMediaBinary(mediaId: string): Promise<{
  blob: Blob;
  contentType: string;
}> {
  if (!mediaId.trim()) {
    throw new AppError('media_download', 'Media ID tidak valid atau kosong.', 400);
  }

  try {
    const res = await fetchWithTimeout(
      EDGE_FUNCTIONS.SEND_MESSAGE,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'download_media',
          media_id: mediaId,
        }),
      },
      45000
    );

    if (!res.ok) {
      const data = await parseJsonSafe(res);
      throw parseEdgeErrorPayload(res.status, data, 'Gagal mengunduh media dari Meta.');
    }

    const contentType = res.headers.get('content-type') || 'application/octet-stream';
    if (contentType.includes('application/json')) {
      const data = await parseJsonSafe(res);
      throw parseEdgeErrorPayload(502, data, 'Respon unduh media bukan file biner.');
    }

    const blob = await res.blob();
    return { blob, contentType };
  } catch (err) {
    throw normalizeAppError(err, 'media_download');
  }
}

export async function callInteraktifEdge(
  payload: Record<string, unknown>
): Promise<SendMessageResponse> {
  const toRaw = typeof payload.to === 'string' ? payload.to : '';
  if (!isValidInternationalWaPhone(toRaw)) {
    throw new AppError(
      'invalid_phone',
      'Nomor WhatsApp tujuan harus format internasional 8–15 digit.',
      400
    );
  }

  try {
    const res = await fetchWithTimeout(EDGE_FUNCTIONS.INTERAKTIF, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...payload,
        to: normalizeWaPhone(toRaw),
      }),
    });

    const data = await parseJsonSafe(res);
    if (!res.ok || data?.success === false) {
      throw parseEdgeErrorPayload(res.status, data, 'Gagal mengirim pesan interaktif.');
    }

    return (data ?? { success: true }) as unknown as SendMessageResponse;
  } catch (err) {
    throw normalizeAppError(err, 'edge_function');
  }
}
