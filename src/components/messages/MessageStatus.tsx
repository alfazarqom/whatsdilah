import { AlertCircle, Check, CheckCheck, Clock } from 'lucide-react';

interface MessageStatusProps {
  direction: 'inbound' | 'outbound';
  status: string;
}

export function MessageStatus({ direction, status }: MessageStatusProps) {
  if (direction === 'inbound') {
    return null;
  }

  switch (status) {
    case 'pending':
      return (
        <Clock
          className="h-3.5 w-3.5 text-[var(--wa-text-secondary)] shrink-0"
          aria-label="Menunggu dikirim"
        />
      );
    case 'sent':
      return (
        <Check
          className="h-3.5 w-3.5 text-[var(--wa-text-secondary)] shrink-0"
          aria-label="Terkirim"
        />
      );
    case 'delivered':
      return (
        <CheckCheck
          className="h-3.5 w-3.5 text-[var(--wa-text-secondary)] shrink-0"
          aria-label="Tersampaikan"
        />
      );
    case 'read':
      return (
        <CheckCheck
          className="h-3.5 w-3.5 text-[var(--wa-tick-read)] shrink-0"
          aria-label="Dibaca"
        />
      );
    case 'failed':
      return (
        <AlertCircle
          className="h-3.5 w-3.5 text-red-600 dark:text-red-400 shrink-0"
          aria-label="Gagal dikirim"
        />
      );
    default:
      return (
        <Check
          className="h-3.5 w-3.5 text-[var(--wa-text-secondary)] shrink-0"
          aria-label={status}
        />
      );
  }
}
