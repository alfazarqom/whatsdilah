import type { AfdilaMessageRow } from '@/src/types/database.types';
import type { OutboundMessageStatus } from '@/src/types/message.types';

export function normalizeWaPhone(input: string): string {
  return input.replace(/[^\d]/g, '');
}

export function isValidInternationalWaPhone(input: string): boolean {
  const digits = normalizeWaPhone(input);
  return /^\d{8,15}$/.test(digits);
}

export function formatWaPhoneDisplay(waId: string): string {
  const digits = normalizeWaPhone(waId);
  if (!digits) return waId;
  if (digits.startsWith('62') && digits.length >= 10) {
    return `+62 ${digits.slice(2, 5)}-${digits.slice(5, 9)}-${digits.slice(9)}`;
  }
  return `+${digits}`;
}

export function getInitials(label: string): string {
  const cleaned = label.trim();
  if (!cleaned) return '?';
  if (/^\+?\d+$/.test(cleaned.replace(/\s+/g, ''))) {
    return cleaned.slice(-2);
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const AVATAR_TONES = [
  'bg-emerald-700 text-white',
  'bg-teal-700 text-white',
  'bg-cyan-700 text-white',
  'bg-sky-700 text-white',
  'bg-indigo-700 text-white',
  'bg-amber-700 text-white',
  'bg-rose-700 text-white',
];

export function getAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function getMessageEffectiveTimestamp(msg: Pick<AfdilaMessageRow, 'sent_at' | 'received_at' | 'created_at'>): string {
  return msg.sent_at || msg.received_at || msg.created_at;
}

export function formatTimeShort(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatConversationListTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfDate.getTime()) / 86400000);

  if (diffDays === 0) {
    return formatTimeShort(iso);
  }
  if (diffDays === 1) {
    return 'Kemarin';
  }
  if (diffDays > 1 && diffDays < 7) {
    return new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(date);
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }).format(date);
}

export function formatDateSeparator(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfDate.getTime()) / 86400000);

  if (diffDays === 0) return 'Hari ini';
  if (diffDays === 1) return 'Kemarin';
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getDateKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes) || bytes <= 0) {
    return 'Ukuran tidak diketahui';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

const OUTBOUND_STATUS_RANK: Record<OutboundMessageStatus, number> = {
  pending: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  failed: 99,
};

/**
 * Ensures outbound status never regresses backwards (pending -> sent -> delivered -> read).
 * Failed is handled explicitly from actual backend status.
 */
export function resolveMonotonicOutboundStatus(
  currentStatus: string | undefined,
  incomingStatus: string
): OutboundMessageStatus {
  if (incomingStatus === 'failed') return 'failed';
  if (currentStatus === 'failed' && incomingStatus !== 'sent' && incomingStatus !== 'delivered' && incomingStatus !== 'read') {
    return 'failed';
  }
  const normalizedIncoming = (
    incomingStatus in OUTBOUND_STATUS_RANK ? incomingStatus : 'sent'
  ) as OutboundMessageStatus;
  if (!currentStatus || !(currentStatus in OUTBOUND_STATUS_RANK) || currentStatus === 'failed') {
    return normalizedIncoming;
  }
  const currentTyped = currentStatus as OutboundMessageStatus;
  return OUTBOUND_STATUS_RANK[normalizedIncoming] >= OUTBOUND_STATUS_RANK[currentTyped]
    ? normalizedIncoming
    : currentTyped;
}
