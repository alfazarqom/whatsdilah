import { RefreshCw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export function PWAUpdateToast() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    let mounted = true;
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        if (mounted) {
          setNeedRefresh(true);
        }
      },
    });
    updateFnRef.current = updateSW;

    return () => {
      mounted = false;
    };
  }, []);

  if (!needRefresh) return null;

  return (
    <div className="bg-[var(--wa-primary)] text-white px-4 py-2 flex items-center justify-between gap-3 text-xs shrink-0">
      <span>Pembaruan aplikasi tersedia. Muat ulang untuk versi terbaru.</span>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void updateFnRef.current?.(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--wa-accent)] text-[#111b21] font-semibold cursor-pointer"
        >
          <RefreshCw className="h-3 w-3" />
          Perbarui
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          aria-label="Tutup pemberitahuan pembaruan"
          className="p-1 rounded hover:bg-white/10 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
