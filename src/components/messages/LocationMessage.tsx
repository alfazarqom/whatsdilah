import { ExternalLink, MapPin } from 'lucide-react';
import type { Json } from '@/src/types/database.types';

interface LocationMessageProps {
  body: string | null;
  rawMessage: Json | null;
}

export function LocationMessage({ body, rawMessage }: LocationMessageProps) {
  const rawObj =
    rawMessage && typeof rawMessage === 'object' && !Array.isArray(rawMessage)
      ? (rawMessage as Record<string, unknown>)
      : null;
  const loc =
    rawObj?.location && typeof rawObj.location === 'object' && !Array.isArray(rawObj.location)
      ? (rawObj.location as Record<string, unknown>)
      : null;

  const lat = typeof loc?.latitude === 'number' ? loc.latitude : null;
  const lng = typeof loc?.longitude === 'number' ? loc.longitude : null;
  const name = typeof loc?.name === 'string' ? loc.name : null;
  const address = typeof loc?.address === 'string' ? loc.address : null;

  const mapsUrl =
    lat !== null && lng !== null
      ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
      : null;

  return (
    <div className="space-y-1.5 min-w-[210px] max-w-[280px]">
      <div className="rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-[var(--wa-border)]/70 p-3 flex items-start gap-2.5">
        <div className="h-9 w-9 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <MapPin className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-[var(--wa-text-primary)] truncate">
            {name || 'Lokasi Dibagikan'}
          </p>
          {address && (
            <p className="text-xs text-[var(--wa-text-secondary)] mt-0.5 break-words">{address}</p>
          )}
          {lat !== null && lng !== null ? (
            <p className="text-[11px] font-mono-tabular text-[var(--wa-text-secondary)] mt-1">
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </p>
          ) : (
            body && <p className="text-xs text-[var(--wa-text-secondary)] mt-0.5">{body}</p>
          )}
        </div>
      </div>

      {mapsUrl && (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--wa-green)] hover:underline px-0.5"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Buka di Peta
        </a>
      )}
    </div>
  );
}
