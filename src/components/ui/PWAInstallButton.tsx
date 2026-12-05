import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showManualGuide, setShowManualGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <p className="text-xs font-medium text-[var(--wa-green)]">
          Aplikasi sudah terpasang dalam mode standalone.
        </p>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowManualGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          variant === 'card'
            ? 'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--wa-green)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer'
            : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wa-green)]/12 text-[var(--wa-green)] hover:bg-[var(--wa-green)]/20 text-xs font-semibold whitespace-nowrap cursor-pointer'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{isInstallable ? 'Install App' : isIOS ? 'Pasang di iOS' : 'Cara Pasang App'}</span>
      </button>

      {showManualGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowManualGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] shadow-xl p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--wa-text-primary)]">
                Pasang Afdila Inbox
              </h3>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--wa-text-secondary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="text-xs text-[var(--wa-text-secondary)] space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Ketuk ikon <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--wa-text-primary)]"><Share className="h-3.5 w-3.5" /> Share</span> di bilah Safari.
                </li>
                <li>Gulir ke bawah dan pilih <strong className="text-[var(--wa-text-primary)]">Add to Home Screen</strong>.</li>
                <li>Ketuk <strong className="text-[var(--wa-text-primary)]">Add</strong> untuk memasang aplikasi.</li>
              </ol>
            ) : (
              <p className="text-xs text-[var(--wa-text-secondary)] leading-relaxed">
                Buka menu browser (ikon tiga titik di kanan atas) lalu pilih{' '}
                <strong className="text-[var(--wa-text-primary)]">Install app</strong> atau{' '}
                <strong className="text-[var(--wa-text-primary)]">Add to Home screen</strong>.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowManualGuide(false)}
              className="w-full py-2 rounded-lg bg-[var(--wa-panel-muted)] text-xs font-medium text-[var(--wa-text-primary)] hover:bg-[var(--wa-hover)] cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
