import { Loader2, RefreshCw, Sticker } from 'lucide-react';
import { useMediaUrl } from '@/src/hooks/useMediaUrl';

interface StickerMessageProps {
  mediaId: string | null;
}

export function StickerMessage({ mediaId }: StickerMessageProps) {
  const { url, loading, error, reload } = useMediaUrl(mediaId, true);

  if (loading) {
    return (
      <div className="h-28 w-28 flex items-center justify-center rounded-lg bg-black/5 dark:bg-white/5">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--wa-green)]" />
      </div>
    );
  }

  if (error || !url) {
    return (
      <div className="h-28 w-28 flex flex-col items-center justify-center gap-1 rounded-lg bg-black/5 dark:bg-white/5 p-2 text-center">
        <Sticker className="h-6 w-6 text-[var(--wa-text-secondary)]" />
        <span className="text-[11px] text-[var(--wa-text-secondary)]">Stiker</span>
        {mediaId && (
          <button
            type="button"
            onClick={reload}
            className="text-[11px] text-[var(--wa-green)] inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" /> Muat
          </button>
        )}
      </div>
    );
  }

  return (
    <img
      src={url}
      alt="Stiker WhatsApp"
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-32 w-32 object-contain select-none"
    />
  );
}
