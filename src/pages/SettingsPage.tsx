import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Laptop,
  Loader2,
  Monitor,
  Moon,
  Play,
  RefreshCw,
  Send,
  Settings,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/src/components/layout/AppShell';
import { PWAInstallButton } from '@/src/components/ui/PWAInstallButton';
import { useOnlineStatus } from '@/src/hooks/useOnlineStatus';
import { playNotificationSound, SOUND_PRESETS, type SoundPreset } from '@/src/lib/audio';
import { checkBackendConnection } from '@/src/services/conversation.service';
import {
  fetchPushConfig,
  getPushCapabilities,
  listRegisteredDevices,
  type RegisteredPushDevice,
  sendTestPushToSelf,
  subscribeCurrentDevice,
  syncDevicePreferences,
  unsubscribeCurrentDevice,
} from '@/src/services/push.service';
import { type ThemePreference, useAppStore } from '@/src/stores/appStore';

function formatDeviceDate(iso: string | null): string {
  if (!iso) return 'Belum pernah';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SettingsPage() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const notificationsEnabled = useAppStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useAppStore((s) => s.setNotificationsEnabled);
  const deviceId = useAppStore((s) => s.deviceId);
  const deviceToken = useAppStore((s) => s.deviceToken);
  const pushEnabled = useAppStore((s) => s.pushEnabled);
  const setPushEnabled = useAppStore((s) => s.setPushEnabled);
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const setSoundEnabled = useAppStore((s) => s.setSoundEnabled);
  const soundPreset = useAppStore((s) => s.soundPreset);
  const setSoundPreset = useAppStore((s) => s.setSoundPreset);
  const messagePreviewEnabled = useAppStore((s) => s.messagePreviewEnabled);
  const setMessagePreviewEnabled = useAppStore((s) => s.setMessagePreviewEnabled);
  const realtimeState = useAppStore((s) => s.realtimeState);
  const isOnline = useOnlineStatus();

  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(
    () => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  );
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const [soundPreviewStatus, setSoundPreviewStatus] = useState<string | null>(null);
  const [devices, setDevices] = useState<RegisteredPushDevice[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [devicesMessage, setDevicesMessage] = useState<string | null>(null);
  const [testPushBusy, setTestPushBusy] = useState(false);

  const pushCaps = getPushCapabilities();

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

  const { data: pushConfig } = useQuery({
    queryKey: ['push-config'],
    queryFn: fetchPushConfig,
    staleTime: 60_000,
  });

  const loadDevices = useCallback(async () => {
    setDevicesLoading(true);
    setDevicesMessage(null);
    try {
      const list = await listRegisteredDevices({ deviceId, deviceToken });
      setDevices(list);
      if (list.length === 0) {
        setDevicesMessage('Belum ada perangkat push yang terdaftar.');
      }
    } catch (err) {
      setDevices([]);
      setDevicesMessage(
        err instanceof Error ? err.message : 'Gagal memuat daftar perangkat push.'
      );
    } finally {
      setDevicesLoading(false);
    }
  }, [deviceId, deviceToken]);

  useEffect(() => {
    if (pushConfig?.backendAvailable && (pushEnabled || devices.length === 0)) {
      void loadDevices();
    }
  }, [pushConfig?.backendAvailable, pushEnabled, loadDevices]);

  const syncPrefsIfPossible = async (override?: {
    push_enabled?: boolean;
    sound_enabled?: boolean;
    sound_preset?: SoundPreset;
    message_preview_enabled?: boolean;
  }) => {
    if (!pushConfig?.backendAvailable) return;
    try {
      await syncDevicePreferences({
        deviceId,
        deviceToken,
        preferences: {
          push_enabled: override?.push_enabled ?? pushEnabled,
          sound_enabled: override?.sound_enabled ?? soundEnabled,
          sound_preset: override?.sound_preset ?? soundPreset,
          message_preview_enabled:
            override?.message_preview_enabled ?? messagePreviewEnabled,
        },
      });
    } catch {
      // Ignore if device is not yet registered on backend
    }
  };

  const handleToggleBrowserNotifications = async () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }

    if (typeof Notification === 'undefined') {
      return;
    }

    if (Notification.permission === 'granted') {
      setPermissionState('granted');
      setNotificationsEnabled(true);
      return;
    }

    const permission = await Notification.requestPermission();
    setPermissionState(permission);
    if (permission === 'granted') {
      setNotificationsEnabled(true);
    }
  };

  const handleToggleWebPush = async () => {
    setPushFeedback(null);
    setPushBusy(true);
    try {
      if (pushEnabled) {
        await unsubscribeCurrentDevice({ deviceId, deviceToken });
        setPushEnabled(false);
        setPushFeedback({
          type: 'info',
          message: 'Web Push pada perangkat ini dinonaktifkan.',
        });
        if (pushConfig?.backendAvailable) {
          void loadDevices();
        }
        return;
      }

      await subscribeCurrentDevice({
        deviceId,
        deviceToken,
        preferences: {
          push_enabled: true,
          sound_enabled: soundEnabled,
          sound_preset: soundPreset,
          message_preview_enabled: messagePreviewEnabled,
        },
      });

      if (typeof Notification !== 'undefined') {
        setPermissionState(Notification.permission);
      }
      setPushEnabled(true);
      setNotificationsEnabled(true);
      setPushFeedback({
        type: 'success',
        message: 'Web Push aktif. Perangkat ini siap menerima notifikasi saat aplikasi tertutup.',
      });
      void loadDevices();
    } catch (err) {
      if (typeof Notification !== 'undefined') {
        setPermissionState(Notification.permission);
      }
      setPushEnabled(false);
      setPushFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengaktifkan Web Push.',
      });
    } finally {
      setPushBusy(false);
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    void syncPrefsIfPossible({ sound_enabled: next });
  };

  const handleSelectPreset = (preset: SoundPreset) => {
    setSoundPreset(preset);
    setSoundPreviewStatus(null);
    void syncPrefsIfPossible({ sound_preset: preset });
  };

  const handlePreviewSound = async () => {
    const ok = await playNotificationSound(soundPreset, { isPreview: true });
    setSoundPreviewStatus(
      ok
        ? `Memutar nada "${SOUND_PRESETS.find((p) => p.id === soundPreset)?.label || soundPreset}".`
        : 'Audio diblokir browser. Sentuh halaman terlebih dahulu lalu coba lagi.'
    );
  };

  const handleToggleMessagePreview = () => {
    const next = !messagePreviewEnabled;
    setMessagePreviewEnabled(next);
    void syncPrefsIfPossible({ message_preview_enabled: next });
  };

  const handleTestSelfPush = async () => {
    setTestPushBusy(true);
    setPushFeedback(null);
    try {
      await sendTestPushToSelf({ deviceId, deviceToken });
      setPushFeedback({
        type: 'success',
        message: 'Notifikasi uji dikirim ke antrean perangkat ini.',
      });
    } catch (err) {
      setPushFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal mengirim notifikasi uji Web Push.',
      });
    } finally {
      setTestPushBusy(false);
    }
  };

  const notifSupported = typeof Notification !== 'undefined';
  const notifDenied = permissionState === 'denied';
  const permissionLabel =
    permissionState === 'granted'
      ? 'Diizinkan'
      : permissionState === 'denied'
        ? 'Diblokir'
        : permissionState === 'default'
          ? 'Belum Diminta'
          : 'Tidak Didukung';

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

            {/* Notifications & Sound */}
            <section className="rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-5 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <BellRing className="h-4 w-4 text-[var(--wa-green)]" />
                    <h2 className="text-sm font-semibold text-[var(--wa-text-primary)]">
                      Notifikasi &amp; Suara
                    </h2>
                  </div>
                  <p className="text-xs text-[var(--wa-text-secondary)]">
                    Atur notifikasi aktif, Web Push saat aplikasi tertutup, serta suara pesan masuk.
                  </p>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 border ${
                    permissionState === 'granted'
                      ? 'bg-[var(--wa-green)]/12 text-[var(--wa-green)] border-[var(--wa-green)]/30'
                      : permissionState === 'denied'
                        ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30'
                        : 'bg-[var(--wa-panel-muted)] text-[var(--wa-text-secondary)] border-[var(--wa-border)]'
                  }`}
                >
                  Izin: {permissionLabel}
                </span>
              </div>

              {!pushCaps.supported && pushCaps.reason && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{pushCaps.reason}</p>
                </div>
              )}

              {/* Foreground Browser Notification */}
              <div className="flex items-center justify-between gap-4 pt-1 border-t border-[var(--wa-border)]/70">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[var(--wa-text-secondary)]" />
                    <h3 className="text-xs font-semibold text-[var(--wa-text-primary)]">
                      Notifikasi Browser (Aplikasi Terbuka)
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--wa-text-secondary)]">
                    {!notifSupported
                      ? 'Browser ini tidak mendukung Web Notifications API.'
                      : notifDenied
                        ? 'Izin notifikasi diblokir pada pengaturan browser.'
                        : 'Tampilkan notifikasi saat ada pesan masuk di chat lain atau tab tersembunyi.'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!notifSupported || notifDenied}
                  onClick={() => void handleToggleBrowserNotifications()}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-40 ${
                    notificationsEnabled
                      ? 'bg-[var(--wa-green)] text-white'
                      : 'bg-[var(--wa-panel-muted)] text-[var(--wa-text-primary)] border border-[var(--wa-border)]'
                  }`}
                >
                  {notificationsEnabled ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              {/* Background Web Push */}
              <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--wa-border)]/70">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-[var(--wa-text-secondary)]" />
                    <h3 className="text-xs font-semibold text-[var(--wa-text-primary)]">
                      Push Notification (Aplikasi Tertutup)
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--wa-text-secondary)]">
                    {pushConfig && !pushConfig.backendAvailable
                      ? 'Menunggu deployment Edge Function afdila-push-subscribe di Supabase.'
                      : 'Terima notifikasi di perangkat ini meski browser atau aplikasi ditutup.'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={pushBusy || !pushCaps.supported || notifDenied}
                  onClick={() => void handleToggleWebPush()}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                    pushEnabled
                      ? 'bg-[var(--wa-green)] text-white'
                      : 'bg-[var(--wa-panel-muted)] text-[var(--wa-text-primary)] border border-[var(--wa-border)]'
                  }`}
                >
                  {pushBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{pushEnabled ? 'Aktif' : 'Aktifkan'}</span>
                </button>
              </div>

              {pushFeedback && (
                <div
                  className={`rounded-xl p-3 text-xs border ${
                    pushFeedback.type === 'success'
                      ? 'bg-[var(--wa-green)]/10 border-[var(--wa-green)]/30 text-[var(--wa-green)]'
                      : pushFeedback.type === 'error'
                        ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
                        : 'bg-[var(--wa-panel-muted)] border-[var(--wa-border)] text-[var(--wa-text-secondary)]'
                  }`}
                >
                  {pushFeedback.message}
                </div>
              )}

              {/* Sound Notification Toggle & Preset */}
              <div className="space-y-3 pt-3 border-t border-[var(--wa-border)]/70">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      {soundEnabled ? (
                        <Volume2 className="h-4 w-4 text-[var(--wa-green)]" />
                      ) : (
                        <VolumeX className="h-4 w-4 text-[var(--wa-text-secondary)]" />
                      )}
                      <h3 className="text-xs font-semibold text-[var(--wa-text-primary)]">
                        Suara Notifikasi (Saat Aplikasi Aktif)
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--wa-text-secondary)]">
                      Putar efek suara ringan saat pesan inbound masuk selama aplikasi dibuka.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleSound}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                      soundEnabled
                        ? 'bg-[var(--wa-green)] text-white'
                        : 'bg-[var(--wa-panel-muted)] text-[var(--wa-text-primary)] border border-[var(--wa-border)]'
                    }`}
                  >
                    {soundEnabled ? 'Aktif' : 'Bisukan'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {SOUND_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        soundPreset === preset.id
                          ? 'bg-[var(--wa-green)]/12 border-[var(--wa-green)] text-[var(--wa-text-primary)]'
                          : 'bg-[var(--wa-panel-muted)] border-[var(--wa-border)] text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)]'
                      }`}
                    >
                      <div className="text-xs font-semibold flex items-center justify-between">
                        <span>{preset.label}</span>
                        {soundPreset === preset.id && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--wa-green)]" />
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--wa-text-secondary)] mt-0.5">
                        {preset.description}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePreviewSound()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-xs font-medium text-[var(--wa-text-primary)] hover:border-[var(--wa-green)] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-[var(--wa-green)]" />
                    <span>Uji Suara</span>
                  </button>
                  {soundPreviewStatus && (
                    <span className="text-[11px] text-[var(--wa-text-secondary)]">
                      {soundPreviewStatus}
                    </span>
                  )}
                </div>
              </div>

              {/* Message Preview Privacy */}
              <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--wa-border)]/70">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    {messagePreviewEnabled ? (
                      <Eye className="h-4 w-4 text-[var(--wa-text-secondary)]" />
                    ) : (
                      <EyeOff className="h-4 w-4 text-[var(--wa-text-secondary)]" />
                    )}
                    <h3 className="text-xs font-semibold text-[var(--wa-text-primary)]">
                      Pratinjau Isi Pesan di Notifikasi
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--wa-text-secondary)]">
                    Jika nonaktif, notifikasi hanya menampilkan &ldquo;Pesan baru diterima&rdquo; tanpa isi teks.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleToggleMessagePreview}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                    messagePreviewEnabled
                      ? 'bg-[var(--wa-green)] text-white'
                      : 'bg-[var(--wa-panel-muted)] text-[var(--wa-text-primary)] border border-[var(--wa-border)]'
                  }`}
                >
                  {messagePreviewEnabled ? 'Tampilkan' : 'Sembunyikan'}
                </button>
              </div>
            </section>

            {/* Push Device Management */}
            <section className="rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Laptop className="h-4 w-4 text-[var(--wa-green)]" />
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--wa-text-primary)]">
                      Perangkat Push Terdaftar
                    </h2>
                    <p className="text-[11px] text-[var(--wa-text-secondary)]">
                      ID Perangkat ini: <span className="font-mono">{deviceId.slice(0, 8)}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={testPushBusy || !pushEnabled || !pushConfig?.backendAvailable}
                    onClick={() => void handleTestSelfPush()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-xs font-medium text-[var(--wa-text-primary)] disabled:opacity-40 cursor-pointer"
                  >
                    {testPushBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5 text-[var(--wa-green)]" />
                    )}
                    <span>Uji Push</span>
                  </button>
                  <button
                    type="button"
                    disabled={devicesLoading}
                    onClick={() => void loadDevices()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--wa-green)] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${devicesLoading ? 'animate-spin' : ''}`}
                    />
                    <span>Muat Ulang</span>
                  </button>
                </div>
              </div>

              {devices.length > 0 ? (
                <div className="space-y-2">
                  {devices.map((dev) => (
                    <div
                      key={dev.id}
                      className="p-3 rounded-xl bg-[var(--wa-panel-muted)] border border-[var(--wa-border)]/70 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[var(--wa-text-primary)] truncate">
                            {dev.device_label}
                          </span>
                          {dev.is_current && (
                            <span className="px-2 py-0.5 rounded bg-[var(--wa-green)]/12 text-[var(--wa-green)] text-[10px] font-semibold">
                              Perangkat ini
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--wa-text-secondary)] mt-0.5">
                          Platform: {dev.platform} · Aktif terakhir: {formatDeviceDate(dev.last_seen_at)}
                        </p>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                          dev.is_active
                            ? 'bg-[var(--wa-green)]/12 text-[var(--wa-green)]'
                            : 'bg-zinc-500/15 text-[var(--wa-text-secondary)]'
                        }`}
                      >
                        {dev.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--wa-text-secondary)]">
                  {devicesLoading
                    ? 'Memuat daftar perangkat...'
                    : devicesMessage || 'Belum ada perangkat Web Push yang terdaftar.'}
                </p>
              )}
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
