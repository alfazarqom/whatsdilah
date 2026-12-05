export type ErrorCategory =
  | 'supabase_connection'
  | 'realtime_connection'
  | 'edge_function'
  | 'meta_rejection'
  | 'invalid_phone'
  | 'media_upload'
  | 'media_download'
  | 'network_timeout'
  | 'offline'
  | 'unsupported_message';

export class AppError extends Error {
  public readonly category: ErrorCategory;
  public readonly statusCode?: number;
  public readonly userMessage: string;

  constructor(category: ErrorCategory, userMessage: string, statusCode?: number, internalMsg?: string) {
    super(internalMsg || userMessage);
    this.name = 'AppError';
    this.category = category;
    this.statusCode = statusCode;
    this.userMessage = userMessage;
  }
}

export function normalizeAppError(error: unknown, fallbackCategory: ErrorCategory = 'edge_function'): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return new AppError(
      'offline',
      'Perangkat sedang offline. Periksa koneksi internet Anda sebelum mengirim atau memuat data.'
    );
  }

  if (error instanceof DOMException && error.name === 'AbortError') {
    return new AppError('network_timeout', 'Permintaan melebihi batas waktu. Silakan coba lagi.');
  }

  if (error instanceof TypeError && error.message.toLowerCase().includes('fetch')) {
    return new AppError(
      'supabase_connection',
      'Gagal terhubung ke server backend. Periksa koneksi jaringan Anda.'
    );
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const rawMsg = String((error as { message: unknown }).message);
    if (rawMsg.toLowerCase().includes('international phone number')) {
      return new AppError(
        'invalid_phone',
        'Nomor WhatsApp harus format internasional tanpa tanda + (8–15 digit, contoh: 6281234567890).',
        400,
        rawMsg
      );
    }
    return new AppError(fallbackCategory, rawMsg, undefined, rawMsg);
  }

  return new AppError(fallbackCategory, 'Terjadi gangguan yang tidak terduga. Silakan coba kembali.');
}

export function parseEdgeErrorPayload(
  status: number,
  body: Record<string, unknown> | null,
  fallbackMessage: string
): AppError {
  const errStr = typeof body?.error === 'string' ? body.error : fallbackMessage;
  const detailsStr = typeof body?.details === 'string' ? body.details : '';

  if (errStr.toLowerCase().includes('international phone number')) {
    return new AppError(
      'invalid_phone',
      'Nomor tujuan wajib format internasional 8–15 digit (misal 6281234567890).',
      status,
      errStr
    );
  }

  if (status === 502 || errStr.toLowerCase().includes('meta rejected')) {
    const metaData = body?.meta_error as Record<string, unknown> | undefined;
    const errorData = metaData?.error_data as Record<string, unknown> | undefined;
    const detail =
      (typeof errorData?.details === 'string' && errorData.details) ||
      detailsStr ||
      'Pesan ditolak oleh WhatsApp Cloud API.';
    return new AppError('meta_rejection', `Meta API menolak pesan: ${detail}`, status, errStr);
  }

  if (errStr.toLowerCase().includes('unsupported')) {
    return new AppError('unsupported_message', errStr, status, errStr);
  }

  return new AppError('edge_function', detailsStr ? `${errStr} (${detailsStr})` : errStr, status, errStr);
}
