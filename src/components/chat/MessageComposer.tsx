import {
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Mic,
  Paperclip,
  Send,
  Smile,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/src/hooks/useOnlineStatus';
import { normalizeAppError } from '@/src/lib/errors';
import { formatBytes } from '@/src/lib/utils';
import {
  sendContactsMessage,
  sendLocationMessage,
  sendMediaMessage,
  sendTextMessage,
} from '@/src/services/message.service';
import { useAppStore } from '@/src/stores/appStore';
import type { UIMessage } from '@/src/types/message.types';

interface MessageComposerProps {
  conversationId: string;
  recipientWaId: string;
  onOpenInteractive: () => void;
}

const EMOJI_LIST = [
  '😀', '😊', '😂', '🙏', '👍', '❤️', '🎉', '✅',
  '📦', '🚚', '💳', '📍', '🕒', '✨', '🤝', '👋',
];

type PendingMediaType = 'image' | 'video' | 'audio' | 'document';

export function MessageComposer({
  conversationId,
  recipientWaId,
  onOpenInteractive,
}: MessageComposerProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);

  // Media staging state
  const [stagedFile, setStagedFile] = useState<{
    file: File;
    type: PendingMediaType;
    previewUrl?: string;
  } | null>(null);
  const [mediaCaption, setMediaCaption] = useState('');

  // Location modal
  const [locationModal, setLocationModal] = useState(false);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [locName, setLocName] = useState('');
  const [locAddr, setLocAddr] = useState('');

  // Contact modal
  const [contactModal, setContactModal] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactCompany, setContactCompany] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingTypeRef = useRef<PendingMediaType>('image');

  const isOnline = useOnlineStatus();
  const queryClient = useQueryClient();
  const addOptimisticMessage = useAppStore((s) => s.addOptimisticMessage);
  const updateOptimisticMessage = useAppStore((s) => s.updateOptimisticMessage);
  const removeOptimisticMessage = useAppStore((s) => s.removeOptimisticMessage);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  // Revoke staged preview URL on unmount or change
  useEffect(() => {
    return () => {
      if (stagedFile?.previewUrl) {
        URL.revokeObjectURL(stagedFile.previewUrl);
      }
    };
  }, [stagedFile]);

  const createTempOptimistic = (params: {
    messageType: string;
    body: string | null;
    caption?: string | null;
    fileName?: string | null;
  }): { tempId: string; msg: UIMessage } => {
    const nowIso = new Date().toISOString();
    const tempId = `opt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    return {
      tempId,
      msg: {
        id: tempId,
        clientTempId: tempId,
        isOptimistic: true,
        conversation_id: conversationId,
        wamid: null,
        direction: 'outbound',
        message_type: params.messageType,
        body: params.body,
        status: 'pending',
        sent_at: nowIso,
        created_at: nowIso,
        received_at: null,
        delivered_at: null,
        read_at: null,
        failed_at: null,
        media_id: null,
        mime_type: null,
        file_name: params.fileName ?? null,
        media_size: null,
        caption: params.caption ?? null,
        interactive_data: null,
        context_message_id: null,
        error_code: null,
        error_message: null,
        raw_message: null,
        status_updated_at: nowIso,
        sortTimeMs: Date.now(),
      },
    };
  };

  const reconcileResponse = (
    tempId: string,
    res: { message_id?: string; wamid?: string | null; media_id?: string | null }
  ) => {
    if (res.message_id || res.wamid) {
      updateOptimisticMessage(conversationId, tempId, {
        id: res.message_id || tempId,
        wamid: res.wamid || null,
        media_id: res.media_id || null,
        status: 'sent',
      });
    }
    void queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
    void queryClient.invalidateQueries({ queryKey: ['conversations'] });
  };

  const handleSendText = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    if (!isOnline) {
      setErrorMsg('Perangkat sedang offline. Pesan tidak dapat dikirim.');
      return;
    }

    setErrorMsg(null);
    setEmojiOpen(false);
    setAttachOpen(false);
    setSending(true);

    const { tempId, msg } = createTempOptimistic({
      messageType: 'text',
      body: trimmed,
    });
    addOptimisticMessage(conversationId, msg);
    setText('');

    try {
      const res = await sendTextMessage(recipientWaId, trimmed);
      reconcileResponse(tempId, res);
    } catch (err) {
      const appErr = normalizeAppError(err);
      setErrorMsg(appErr.userMessage);
      removeOptimisticMessage(conversationId, tempId);
      setText(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleSendMedia = async () => {
    if (!stagedFile || sending) return;
    if (!isOnline) {
      setErrorMsg('Perangkat sedang offline. Media tidak dapat diunggah.');
      return;
    }

    setErrorMsg(null);
    setSending(true);

    const { file, type } = stagedFile;
    const caption = mediaCaption.trim() || null;

    const { tempId, msg } = createTempOptimistic({
      messageType: type,
      body: caption,
      caption,
      fileName: file.name,
    });
    addOptimisticMessage(conversationId, msg);

    try {
      const res = await sendMediaMessage({
        to: recipientWaId,
        type,
        file,
        caption: caption ?? undefined,
        filename: file.name,
      });
      setStagedFile(null);
      setMediaCaption('');
      reconcileResponse(tempId, res);
    } catch (err) {
      const appErr = normalizeAppError(err, 'media_upload');
      setErrorMsg(appErr.userMessage);
      removeOptimisticMessage(conversationId, tempId);
    } finally {
      setSending(false);
    }
  };

  const triggerFilePicker = (type: PendingMediaType, accept: string) => {
    pendingTypeRef.current = type;
    setAttachOpen(false);
    if (fileInputRef.current) {
      fileInputRef.current.accept = accept;
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const type = pendingTypeRef.current;
    const previewUrl = type === 'image' ? URL.createObjectURL(file) : undefined;
    setStagedFile({ file, type, previewUrl });
    setMediaCaption('');
    setErrorMsg(null);
  };

  const handleSendLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setErrorMsg(null);
    setSending(true);
    try {
      const latitude = Number(lat);
      const longitude = Number(lng);
      const res = await sendLocationMessage(recipientWaId, {
        latitude,
        longitude,
        name: locName,
        address: locAddr,
      });
      setLocationModal(false);
      setLat('');
      setLng('');
      setLocName('');
      setLocAddr('');
      void queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      if (!res.success) {
        setErrorMsg('Pengiriman lokasi gagal.');
      }
    } catch (err) {
      setErrorMsg(normalizeAppError(err).userMessage);
    } finally {
      setSending(false);
    }
  };

  const handleSendContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setErrorMsg(null);
    setSending(true);
    try {
      await sendContactsMessage(recipientWaId, [
        {
          name: { formatted_name: contactName.trim() },
          phones: contactPhone.trim() ? [{ phone: contactPhone.trim(), type: 'CELL' }] : [],
          org: contactCompany.trim() ? { company: contactCompany.trim() } : undefined,
        },
      ]);
      setContactModal(false);
      setContactName('');
      setContactPhone('');
      setContactCompany('');
      void queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
    } catch (err) {
      setErrorMsg(normalizeAppError(err).userMessage);
    } finally {
      setSending(false);
    }
  };

  const fillBrowserLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Browser tidak mendukung geolokasi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      () => {
        setErrorMsg('Izin lokasi ditolak atau koordinat tidak tersedia.');
      }
    );
  };

  return (
    <div className="shrink-0 bg-[var(--wa-panel-muted)] border-t border-[var(--wa-border)] relative">
      {/* Error Banner */}
      {errorMsg && (
        <div className="px-4 py-2 bg-red-500/12 border-b border-red-500/20 flex items-center justify-between gap-2 text-xs text-red-700 dark:text-red-300">
          <span className="break-words">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Tutup error"
            className="p-1 rounded hover:bg-black/5 shrink-0 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Staged Media Preview Bar */}
      {stagedFile && (
        <div className="p-3 bg-[var(--wa-panel)] border-b border-[var(--wa-border)] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {stagedFile.previewUrl ? (
                <img
                  src={stagedFile.previewUrl}
                  alt="Pratinjau lampiran"
                  className="h-12 w-12 rounded-lg object-cover border border-[var(--wa-border)] shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-lg bg-[var(--wa-green)]/12 text-[var(--wa-green)] flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--wa-text-primary)] truncate">
                  {stagedFile.file.name}
                </p>
                <p className="text-[11px] text-[var(--wa-text-secondary)] tabular-nums">
                  {stagedFile.type.toUpperCase()} · {formatBytes(stagedFile.file.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStagedFile(null)}
              disabled={sending}
              aria-label="Batalkan lampiran"
              className="h-9 w-9 rounded-full flex items-center justify-center text-[var(--wa-text-secondary)] hover:bg-[var(--wa-hover)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {stagedFile.type !== 'audio' && (
              <input
                type="text"
                value={mediaCaption}
                onChange={(e) => setMediaCaption(e.target.value)}
                placeholder="Tambahkan keterangan (opsional)..."
                disabled={sending}
                className="flex-1 h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] text-sm text-[var(--wa-text-primary)] placeholder:text-[var(--wa-text-secondary)] focus:outline-2 focus:outline-[var(--wa-green)]"
              />
            )}
            <button
              type="button"
              onClick={() => void handleSendMedia()}
              disabled={sending || !isOnline}
              className="h-10 px-4 rounded-lg bg-[var(--wa-green)] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 ml-auto cursor-pointer"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {sending ? 'Mengunggah...' : 'Kirim Media'}
            </button>
          </div>
        </div>
      )}

      {/* Emoji Popover */}
      {emojiOpen && (
        <div className="absolute bottom-full left-3 mb-2 z-30 w-64 rounded-xl bg-[var(--wa-panel)] border border-[var(--wa-border)] shadow-lg p-2.5">
          <div className="grid grid-cols-8 gap-1">
            {EMOJI_LIST.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setText((prev) => prev + emoji);
                  textareaRef.current?.focus();
                }}
                className="h-8 w-8 rounded-lg hover:bg-[var(--wa-hover)] flex items-center justify-center text-lg cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Attachment Popover */}
      {attachOpen && (
        <div className="absolute bottom-full left-12 mb-2 z-30 w-56 rounded-xl bg-[var(--wa-panel)] border border-[var(--wa-border)] shadow-lg py-1.5">
          <button
            type="button"
            onClick={() => triggerFilePicker('image', 'image/jpeg,image/png,image/webp')}
            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-xs font-medium text-[var(--wa-text-primary)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <ImageIcon className="h-4 w-4 text-sky-600" />
            Gambar (JPG / PNG / WebP)
          </button>
          <button
            type="button"
            onClick={() => triggerFilePicker('video', 'video/mp4,video/3gpp')}
            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-xs font-medium text-[var(--wa-text-primary)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <Film className="h-4 w-4 text-rose-600" />
            Video (MP4)
          </button>
          <button
            type="button"
            onClick={() => triggerFilePicker('audio', 'audio/*')}
            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-xs font-medium text-[var(--wa-text-primary)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <Mic className="h-4 w-4 text-amber-600" />
            Audio
          </button>
          <button
            type="button"
            onClick={() => triggerFilePicker('document', '.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv')}
            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-xs font-medium text-[var(--wa-text-primary)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <FileText className="h-4 w-4 text-indigo-600" />
            Dokumen
          </button>
          <div className="my-1 border-t border-[var(--wa-border)]" />
          <button
            type="button"
            onClick={() => {
              setAttachOpen(false);
              setLocationModal(true);
            }}
            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-xs font-medium text-[var(--wa-text-primary)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <MapPin className="h-4 w-4 text-emerald-600" />
            Lokasi
          </button>
          <button
            type="button"
            onClick={() => {
              setAttachOpen(false);
              setContactModal(true);
            }}
            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-xs font-medium text-[var(--wa-text-primary)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <UserRound className="h-4 w-4 text-teal-600" />
            Kartu Kontak
          </button>
          <button
            type="button"
            onClick={() => {
              setAttachOpen(false);
              onOpenInteractive();
            }}
            className="w-full px-3.5 py-2.5 flex items-center gap-3 text-xs font-medium text-[var(--wa-green)] hover:bg-[var(--wa-hover)] cursor-pointer"
          >
            <Layers className="h-4 w-4" />
            Pesan Interaktif / Template
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Main Composer Row */}
      <div className="px-2 sm:px-3 py-2 flex items-end gap-1.5">
        <button
          type="button"
          onClick={() => {
            setEmojiOpen((v) => !v);
            setAttachOpen(false);
          }}
          aria-label="Pilih emoji"
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 cursor-pointer"
        >
          <Smile className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setAttachOpen((v) => !v);
            setEmojiOpen(false);
          }}
          aria-label="Lampirkan file atau pesan khusus"
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[var(--wa-text-secondary)] hover:text-[var(--wa-text-primary)] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 cursor-pointer"
        >
          <Paperclip className="h-5 w-5" />
        </button>

        <div className="flex-1 min-w-0 bg-[var(--wa-panel)] rounded-2xl border border-[var(--wa-border)]/80 px-3.5 py-2 flex items-center">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSendText();
              }
            }}
            placeholder={isOnline ? 'Ketik pesan' : 'Sedang offline...'}
            disabled={sending}
            className="w-full bg-transparent text-[14.5px] leading-snug text-[var(--wa-text-primary)] placeholder:text-[var(--wa-text-secondary)] focus:outline-none resize-none max-h-[120px] wa-scroll"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleSendText()}
          disabled={sending || !text.trim() || !isOnline}
          aria-label="Kirim pesan"
          className="min-h-[44px] min-w-[44px] rounded-full bg-[var(--wa-green)] text-white flex items-center justify-center shrink-0 hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
        >
          {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
        </button>
      </div>

      {/* Location Modal */}
      {locationModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => !sending && setLocationModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--wa-text-primary)]">
                Kirim Lokasi
              </h3>
              <button
                type="button"
                onClick={() => setLocationModal(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--wa-text-secondary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSendLocation(e)} className="space-y-3">
              <button
                type="button"
                onClick={fillBrowserLocation}
                className="w-full py-2 px-3 rounded-lg bg-[var(--wa-green)]/12 text-[var(--wa-green)] text-xs font-semibold hover:bg-[var(--wa-green)]/20 cursor-pointer"
              >
                Ambil Koordinat Perangkat Saat Ini
              </button>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-[var(--wa-text-secondary)]">Latitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    placeholder="-6.200000"
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--wa-text-secondary)]">Longitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    placeholder="106.816666"
                    className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-[var(--wa-text-secondary)]">Nama Tempat</label>
                <input
                  type="text"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="Kantor Pusat"
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--wa-text-secondary)]">Alamat</label>
                <input
                  type="text"
                  value={locAddr}
                  onChange={(e) => setLocAddr(e.target.value)}
                  placeholder="Jl. Sudirman No. 1, Jakarta"
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLocationModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--wa-text-secondary)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-4 py-2 rounded-lg bg-[var(--wa-green)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {sending ? 'Mengirim...' : 'Kirim Lokasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contact Modal */}
      {contactModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => !sending && setContactModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[var(--wa-panel)] border border-[var(--wa-border)] shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--wa-text-primary)]">
                Kirim Kartu Kontak
              </h3>
              <button
                type="button"
                onClick={() => setContactModal(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--wa-text-secondary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSendContact(e)} className="space-y-3">
              <div>
                <label className="text-xs text-[var(--wa-text-secondary)]">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Budi Santoso"
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--wa-text-secondary)]">Nomor Telepon *</label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+6281234567890"
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label className="text-xs text-[var(--wa-text-secondary)]">Perusahaan (Opsional)</label>
                <input
                  type="text"
                  value={contactCompany}
                  onChange={(e) => setContactCompany(e.target.value)}
                  placeholder="PT Afdila Digital"
                  className="mt-1 w-full h-10 px-3 rounded-lg bg-[var(--wa-panel-muted)] border border-[var(--wa-border)] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContactModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--wa-text-secondary)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-4 py-2 rounded-lg bg-[var(--wa-green)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {sending ? 'Mengirim...' : 'Kirim Kontak'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
