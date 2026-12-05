import { Download, FileText, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { formatBytes } from '@/src/lib/utils';
import { downloadMediaToDisk } from '@/src/services/media.service';

interface DocumentMessageProps {
  mediaId: string | null;
  fileName: string | null;
  mimeType: string | null;
  mediaSize: number | null;
  caption: string | null;
}

export function DocumentMessage({
  mediaId,
  fileName,
  mimeType,
  mediaSize,
  caption,
}: DocumentMessageProps) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    if (!mediaId || downloading) return;
    setDownloading(true);
    setError(null);
    try {
      await downloadMediaToDisk(mediaId, fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh dokumen');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-1.5 min-w-[220px] max-w-[300px]">
      <div className="flex items-center justify-between gap-3 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-[var(--wa-border)]/70 p-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-10 w-10 rounded-lg bg-[var(--wa-green)]/15 text-[var(--wa-green)] flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[var(--wa-text-primary)] truncate">
              {fileName || 'Dokumen'}
            </p>
            <p className="text-[11px] text-[var(--wa-text-secondary)] truncate tabular-nums">
              {[mimeType?.split('/')[1]?.toUpperCase(), mediaSize ? formatBytes(mediaSize) : null]
                .filter(Boolean)
                .join(' · ') || 'File dokumen'}
            </p>
          </div>
        </div>

        {mediaId && (
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading}
            aria-label="Unduh dokumen"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[var(--wa-text-primary)] hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-50 shrink-0 cursor-pointer"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      {caption && (
        <p className="text-[14px] leading-snug text-[var(--wa-text-primary)] whitespace-pre-wrap break-words">
          {caption}
        </p>
      )}
    </div>
  );
}
