import { CornerDownRight, List, MapPin, ShoppingBag, Workflow } from 'lucide-react';
import type { Json } from '@/src/types/database.types';
import { FlowResponseMessage } from './FlowResponseMessage';

interface InteractiveMessageProps {
  interactiveData: Json | null;
  body: string | null;
}

export function InteractiveMessage({ interactiveData, body }: InteractiveMessageProps) {
  const data =
    interactiveData && typeof interactiveData === 'object' && !Array.isArray(interactiveData)
      ? (interactiveData as Record<string, unknown>)
      : null;

  const subtype = typeof data?.type === 'string' ? data.type : '';

  if (subtype === 'nfm_reply') {
    return <FlowResponseMessage interactiveData={interactiveData} body={body} />;
  }

  // Inbound button_reply or list_reply
  if (subtype === 'button_reply' || subtype === 'list_reply') {
    const replyKey = subtype === 'button_reply' ? 'button_reply' : 'list_reply';
    const reply =
      data?.[replyKey] && typeof data[replyKey] === 'object' && !Array.isArray(data[replyKey])
        ? (data[replyKey] as Record<string, unknown>)
        : null;
    const title = typeof reply?.title === 'string' ? reply.title : body || 'Balasan Interaktif';
    const description = typeof reply?.description === 'string' ? reply.description : null;

    return (
      <div className="space-y-1 min-w-[180px] max-w-[300px]">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--wa-green)]">
          <CornerDownRight className="h-3.5 w-3.5 shrink-0" />
          <span>{subtype === 'button_reply' ? 'Pilihan Tombol' : 'Pilihan Daftar'}</span>
        </div>
        <p className="text-[14.5px] font-semibold text-[var(--wa-text-primary)] break-words">
          {title}
        </p>
        {description && (
          <p className="text-xs text-[var(--wa-text-secondary)] break-words">{description}</p>
        )}
      </div>
    );
  }

  // Outbound interactive structures
  const headerObj =
    data?.header && typeof data.header === 'object' && !Array.isArray(data.header)
      ? (data.header as Record<string, unknown>)
      : null;
  const bodyObj =
    data?.body && typeof data.body === 'object' && !Array.isArray(data.body)
      ? (data.body as Record<string, unknown>)
      : null;
  const footerObj =
    data?.footer && typeof data.footer === 'object' && !Array.isArray(data.footer)
      ? (data.footer as Record<string, unknown>)
      : null;
  const actionObj =
    data?.action && typeof data.action === 'object' && !Array.isArray(data.action)
      ? (data.action as Record<string, unknown>)
      : null;

  const headerText = typeof headerObj?.text === 'string' ? headerObj.text : null;
  const bodyText = typeof bodyObj?.text === 'string' ? bodyObj.text : body || '';
  const footerText = typeof footerObj?.text === 'string' ? footerObj.text : null;

  const buttons = Array.isArray(actionObj?.buttons) ? actionObj.buttons : [];
  const sections = Array.isArray(actionObj?.sections) ? actionObj.sections : [];
  const listButtonLabel = typeof actionObj?.button === 'string' ? actionObj.button : null;

  return (
    <div className="space-y-2 min-w-[210px] max-w-[320px]">
      {headerText && (
        <p className="text-[13.5px] font-semibold text-[var(--wa-text-primary)]">{headerText}</p>
      )}
      {bodyText && (
        <p className="text-[14.5px] leading-[1.45] text-[var(--wa-text-primary)] whitespace-pre-wrap break-words">
          {bodyText}
        </p>
      )}
      {footerText && (
        <p className="text-[11.5px] text-[var(--wa-text-secondary)]">{footerText}</p>
      )}

      {subtype === 'button' && buttons.length > 0 && (
        <div className="pt-1 border-t border-[var(--wa-border)]/70 flex flex-col gap-1">
          {buttons.map((b, i) => {
            const btn = b as Record<string, unknown>;
            const reply =
              btn?.reply && typeof btn.reply === 'object'
                ? (btn.reply as Record<string, unknown>)
                : null;
            const label = typeof reply?.title === 'string' ? reply.title : `Tombol ${i + 1}`;
            return (
              <div
                key={i}
                className="text-center py-1.5 px-2 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[var(--wa-green)]"
              >
                {label}
              </div>
            );
          })}
        </div>
      )}

      {subtype === 'list' && (
        <div className="pt-1 border-t border-[var(--wa-border)]/70 space-y-1.5">
          <div className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[var(--wa-green)]">
            <List className="h-3.5 w-3.5" />
            <span>{listButtonLabel || 'Lihat Daftar'}</span>
          </div>
          {sections.length > 0 && (
            <p className="text-[11px] text-[var(--wa-text-secondary)] text-center tabular-nums">
              {sections.length} bagian ·{' '}
              {sections.reduce(
                (sum, s) =>
                  sum + (Array.isArray((s as Record<string, unknown>)?.rows)
                    ? ((s as Record<string, unknown>).rows as unknown[]).length
                    : 0),
                0
              )}{' '}
              pilihan
            </p>
          )}
        </div>
      )}

      {(subtype === 'product' || subtype === 'product_list') && (
        <div className="pt-1 border-t border-[var(--wa-border)]/70 flex items-center gap-1.5 text-xs font-medium text-[var(--wa-green)]">
          <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
          <span>{subtype === 'product' ? 'Kartu Produk Katalog' : 'Daftar Multi-Produk'}</span>
        </div>
      )}

      {subtype === 'location_request_message' && (
        <div className="pt-1 border-t border-[var(--wa-border)]/70 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[var(--wa-green)]">
          <MapPin className="h-3.5 w-3.5" />
          <span>Kirim Lokasi</span>
        </div>
      )}

      {subtype === 'flow' && (
        <div className="pt-1 border-t border-[var(--wa-border)]/70 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[var(--wa-green)]">
          <Workflow className="h-3.5 w-3.5" />
          <span>
            {typeof (actionObj?.parameters as Record<string, unknown> | undefined)?.flow_cta ===
            'string'
              ? String((actionObj?.parameters as Record<string, unknown>).flow_cta)
              : 'Buka WhatsApp Flow'}
          </span>
        </div>
      )}
    </div>
  );
}
