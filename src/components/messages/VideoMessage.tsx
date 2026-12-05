import { Download, Film, Loader2, RefreshCw } from 'lucide-react';
import { useMediaUrl } from '@/src/hooks/useMediaUrl';
import { downloadMediaToDisk } from '@/src/services/media.service';

interface VideoMessageProps {
  mediaId: string | null;
  caption: string | null;
  fileName: string | null;
}

export function VideoMessage({ mediaId, caption, fileName }: VideoMessageProps) {
  const { url, loading, error, reload } = useMediaUrl(mediaId, false);

  return (
    <div className="space-y-1.5 max-w-[300px]">
      <div className="rounded-lg overflow-hidden bg-black/10 dark:bg-white/5 border border-[var(--wa-border)]/60">
        {!url && !loading && !error && (
          <div className="flex flex-col items-center justify-center h-40 gap-2 p-4 text-center">
            <Film className="h-7 w-7 text-[var(--wa-green)]" />
            <span className="text-xs text-[var(--wa-text-secondary)] truncate max-w-full">
              {fileName || 'Video WhatsApp'}
            </span>
            {mediaId && (
              <button
                type="button"
                onClick={reload}
                className="px-3 py-1.5 rounded-lg bg-[var(--wa-green)] text-white text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                Putar Video
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center h-40 gap-2 text-xs text-[var(--wa-text-secondary)]">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--wa-green)]" />
            <span>Mengunduh video...</span>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center h-40 gap-2 p-4 text-center">
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--wa-panel)] border border-[var(--wa-border)] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba lagi
            </button>
          </div>
        )}

        {url && (
          <div className="relative">
            <video src={url} controls className="w-full max-h-64 bg-black block" />
            {mediaId && (
              <button
                type="button"
                onClick={() => void downloadMediaToDisk(mediaId, fileName)}
                className="mt-1.5 ml-2 mb-1.5 inline-flex items-center gap-1 text-xs text-[var(--wa-green)] hover:underline cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Simpan video
              </button>
            )}
          </div>
        )}
      </div>

      {caption && (
        <p className="text-[14px] leading-snug text-[var(--wa-text-primary)] whitespace-pre-wrap break-words">
          {caption}
        </p>
      )}
    </div>
  );
}
