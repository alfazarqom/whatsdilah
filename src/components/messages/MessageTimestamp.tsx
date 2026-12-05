import { formatTimeShort } from '@/src/lib/utils';

interface MessageTimestampProps {
  timestamp: string;
}

export function MessageTimestamp({ timestamp }: MessageTimestampProps) {
  return (
    <time
      dateTime={timestamp}
      className="text-[11px] leading-none text-[var(--wa-text-secondary)] tabular-nums select-none whitespace-nowrap"
    >
      {formatTimeShort(timestamp)}
    </time>
  );
}
