import { Download, ImageOff, Loader2, Maximize2, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { useMediaUrl } from '@/src/hooks/useMediaUrl';
import { downloadMediaToDisk } from '@/src/services/media.service';

interface ImageMessageProps {
  mediaId: string | null;
  caption: string | null;
  fileName: string | null;
}

export function ImageMessage({ mediaId, caption, fileName }: ImageMessageProps) {
  const { url, loading, error, reload } = useMediaUrl(mediaId, true);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="relative overflow-hidden rounded-lg bg-black/5 dark:bg-white/5 min-w-[200px] max-w-[280px] sm:max-w-[320px]">
        {loading && (
          <div className="flex flex-col items-center justify-center h-48 gap-2 text-xs text-[var(--wa-text-secondary)]">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--wa-green)]" />
            <span>Memuat gambar...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center h-44 px-4 text-center gap-2">
            <ImageOff className="h-6 w-6 text-[var(--wa-text-secondary)]" />
            <p className="text-xs text-[var(--wa-text-secondary)]">{error}</p>
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--wa-panel)] text-[var(--wa-text-primary)] border border-[var(--wa-border)] hover:bg-[var(--wa-hover)] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat ulang
            </button>
          </div>
        )}

        {!loading && !error && url && (
          <div className="group relative">
            <img
              src={url}
              alt={caption || fileName || 'Gambar WhatsApp'}
              loading="lazy"
              referrerPolicy="no-referrer"
              onClick={() => setLightboxOpen(true)}
              className="w-full max-h-72 object-cover cursor-pointer rounded-lg block"
            />
            <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Perbesar gambar"
                className="h-8 w-8 rounded-lg bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              {mediaId && (
                <button
                  type="button"
                  onClick={() => void downloadMediaToDisk(mediaId, fileName)}
                  aria-label="Unduh gambar"
                  className="h-8 w-8 rounded-lg bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {!loading && !error && !url && !mediaId && (
          <div className="flex items-center justify-center h-36 text-xs text-[var(--wa-text-secondary)] gap-1.5">
            <ImageOff className="h-4 w-4" />
            <span>Media ID tidak tersedia</span>
          </div>
        )}
      </div>

      {caption && (
        <p className="text-[14px] leading-snug text-[var(--wa-text-primary)] whitespace-pre-wrap break-words px-0.5">
          {caption}
        </p>
      )}

      {lightboxOpen && url && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="w-full max-w-4xl flex items-center justify-between mb-3 text-white">
            <span className="text-sm truncate">{caption || fileName || 'Pratinjau Gambar'}</span>
            <div className="flex items-center gap-2">
              {mediaId && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void downloadMediaToDisk(mediaId, fileName);
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Unduh
                </button>
              )}
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Tutup pratinjau"
                className="min-h-[40px] min-w-[40px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <img
            src={url}
            alt={caption || fileName || 'Gambar WhatsApp'}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full object-contain rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
