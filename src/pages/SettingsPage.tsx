import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  Database,
  Monitor,
  Moon,
  RefreshCw,
  Settings,
  Smartphone,
  Sun,
} from 'lucide-react';
import { AppShell } from '@/src/components/layout/AppShell';
import { PWAInstallButton } from '@/src/components/ui/PWAInstallButton';
import { useOnlineStatus } from '@/src/hooks/useOnlineStatus';
import { checkBackendConnection } from '@/src/services/conversation.service';
import { type ThemePreference, useAppStore } from '@/src/stores/appStore';

export function SettingsPage() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const notificationsEnabled = useAppStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useAppStore((s) => s.setNotificationsEnabled);
  const realtimeState = useAppStore((s) => s.realtimeState);
  const isOnline = useOnlineStatus();

  const {
    data: health,
    isFetching: checkingHealth,
    isError: healthError,
    refetch: recheckHealth,
  } = useQuery({
    queryKey: ['backend-health'],
    queryFn: checkBackendConnection,
    staleTime: 60_000,
  });

  const handleToggleNotifications = async () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }

    if (typeof Notification === 'undefined') {
      return;
    }

    if (Notification.permission === 'granted') {
      setNotificationsEnabled(true);
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setNotificationsEnabled(true);
    }
  };

  const notifSupported = typeof Notification !== 'undefined';
  const notifDenied = notifSupported && Notification.permission === 'denied';

  return (
    <AppShell hideSidebarOnMobile>
      <div className="flex flex-col h-full min-h-0 bg-[var(--wa-background)]">
        <header className="h-14 shrink-0 px-4 bg-[var(--wa-primary)] lg:bg-[var(--wa-panel-muted)] text-white lg:text-[var(--wa-text-primary)] border-b border-[var(--wa-border)] flex items-center gap-2.5">
          <Settings className="h-5 w-5 text-white lg:text-[var(--wa-green)]" />
          <h1 className="text-base font-semibold">Pengaturan</h1>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto wa-scroll p-4 sm:p-6">
          <div className="max-w-2xl mx-auto space-y-4">
            {/* App Profile */}
            <section className="rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-5 flex items-center gap-4">
              <img
                src="/icon.svg"
                alt="Afdila Inbox"
                className="h-14 w-14 rounded-2xl shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[var(--wa-text-primary)]">
                  Afdila Inbox
                </h2>
                <p className="text-xs text-[var(--wa-text-secondary)] mt-0.5">
                  WhatsApp Cloud API Inbox · Supabase Project mvwflakurihhakdrlteg
                </p>
              </div>
            </section>

            {/* Theme Selection */}
            <section className="rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--wa-text-primary)]">
                  Tema Tampilan
                </h2>
                <p className="text-xs text-[var(--wa-text-secondary)] mt-0.5">
                  Sesuaikan tampilan terang, gelap, atau ikuti sistem perangkat.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'light', label: 'Terang', icon: Sun },
                    { id: 'dark', label: 'Gelap', icon: Moon },
                    { id: 'system', label: 'Sistem', icon: Monitor },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme(id as ThemePreference)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      theme === id
                        ? 'bg-[var(--wa-green)]/12 border-[var(--wa-green)] text-[var(--wa-green)]'
                        : 'bg-[var(--wa-panel-muted)] border-[var(--wa-border)] text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Notifications */}
            <section className="rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-5 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[var(--wa-green)]" />
                  <h2 className="text-sm font-semibold text-[var(--wa-text-primary)]">
                    Notifikasi Pesan Masuk
                  </h2>
                </div>
                <p className="text-xs text-[var(--wa-text-secondary)]">
                  {!notifSupported
                    ? 'Browser ini tidak mendukung Web Notifications API.'
                    : notifDenied
                      ? 'Izin notifikasi diblokir di pengaturan browser.'
                      : 'Tampilkan notifikasi desktop/mobile saat pesan inbound baru tiba.'}
                </p>
              </div>

              <button
                type="button"
                disabled={!notifSupported || notifDenied}
                onClick={() => void handleToggleNotifications()}
                className={`px-4 py-2 rounded-lg text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-40 ${
                  notificationsEnabled
                    ? 'bg-[var(--wa-green)] text-white'
                    : 'bg-[var(--wa-panel-muted)] text-[var(--wa-text-primary)] border border-[var(--wa-border)]'
                }`}
              >
                {notificationsEnabled ? 'Aktif' : 'Aktifkan'}
              </button>
            </section>

            {/* PWA Installation */}
            <section className="rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[var(--wa-green)]" />
                <h2 className="text-sm font-semibold text-[var(--wa-text-primary)]">
                  Instalasi Aplikasi (PWA)
                </h2>
              </div>
              <p className="text-xs text-[var(--wa-text-secondary)] leading-relaxed">
                Pasang Afdila Inbox ke layar utama perangkat untuk pengalaman layar penuh
                dan pembukaan shell aplikasi saat offline. Data percakapan sensitif tidak
                disimpan ke cache publik Service Worker.
              </p>
              <div>
                <PWAInstallButton variant="card" />
              </div>
            </section>

            {/* Backend Connection Status */}
            <section className="rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[var(--wa-green)]" />
                  <h2 className="text-sm font-semibold text-[var(--wa-text-primary)]">
                    Koneksi Backend & Realtime
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void recheckHealth()}
                  disabled={checkingHealth}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--wa-green)] hover:underline cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                  Periksa
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--wa-panel-muted)] border border-[var(--wa-border)]/70">
                  <p className="text-[var(--wa-text-secondary)]">Jaringan</p>
                  <p className="font-semibold text-[var(--wa-text-primary)] mt-1">
                    {isOnline ? 'Online' : 'Offline'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--wa-panel-muted)] border border-[var(--wa-border)]/70">
                  <p className="text-[var(--wa-text-secondary)]">PostgreSQL REST</p>
                  <p className="font-semibold text-[var(--wa-text-primary)] mt-1 flex items-center gap-1 tabular-nums">
                    {healthError ? (
                      <span className="text-red-600 dark:text-red-400">Gangguan</span>
                    ) : health ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--wa-green)]" />
                        <span>Terhubung ({health.latencyMs} ms)</span>
                      </>
                    ) : (
                      <span>Memeriksa...</span>
                    )}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--wa-panel-muted)] border border-[var(--wa-border)]/70">
                  <p className="text-[var(--wa-text-secondary)]">Supabase Realtime</p>
                  <p className="font-semibold text-[var(--wa-text-primary)] mt-1 capitalize">
                    {realtimeState}
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
