import { Download, Loader2, Mic, RefreshCw } from 'lucide-react';
import { useMediaUrl } from '@/src/hooks/useMediaUrl';
import { downloadMediaToDisk } from '@/src/services/media.service';

interface AudioMessageProps {
  mediaId: string | null;
  fileName: string | null;
}

export function AudioMessage({ mediaId, fileName }: AudioMessageProps) {
  const { url, loading, error, reload } = useMediaUrl(mediaId, false);

  return (
    <div className="flex flex-col gap-1.5 min-w-[220px] max-w-[290px]">
      {!url && !loading && !error && (
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-full bg-[var(--wa-green)]/15 text-[var(--wa-green)] flex items-center justify-center shrink-0">
              <Mic className="h-4 w-4" />
            </div>
            <span className="text-xs font-medium text-[var(--wa-text-primary)] truncate">
              {fileName || 'Pesan Suara'}
            </span>
          </div>
          {mediaId && (
            <button
              type="button"
              onClick={reload}
              className="px-3 py-1.5 rounded-lg bg-[var(--wa-green)] text-white text-xs font-medium shrink-0 hover:opacity-90 cursor-pointer"
            >
              Putar
            </button>
          )}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 py-2 text-xs text-[var(--wa-text-secondary)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--wa-green)]" />
          <span>Memuat audio...</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 py-1">
          <span className="text-xs text-red-600 dark:text-red-400 truncate">{error}</span>
          <button
            type="button"
            onClick={reload}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--wa-green)] shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Ulangi
          </button>
        </div>
      )}

      {url && (
        <div className="flex flex-col gap-1">
          <audio src={url} controls className="w-full h-9" />
          {mediaId && (
            <button
              type="button"
              onClick={() => void downloadMediaToDisk(mediaId, fileName)}
              className="self-start inline-flex items-center gap-1 text-[11px] text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)] cursor-pointer"
            >
              <Download className="h-3 w-3" />
              Unduh audio
            </button>
          )}
        </div>
      )}
    </div>
  );
}
