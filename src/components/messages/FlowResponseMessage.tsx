import { CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { Json } from '@/src/types/database.types';

interface FlowResponseMessageProps {
  interactiveData: Json | null;
  body: string | null;
}

export function FlowResponseMessage({ interactiveData, body }: FlowResponseMessageProps) {
  const [expanded, setExpanded] = useState(false);

  const obj =
    interactiveData && typeof interactiveData === 'object' && !Array.isArray(interactiveData)
      ? (interactiveData as Record<string, unknown>)
      : null;
  const nfm =
    obj?.nfm_reply && typeof obj.nfm_reply === 'object' && !Array.isArray(obj.nfm_reply)
      ? (obj.nfm_reply as Record<string, unknown>)
      : null;

  const replyName = typeof nfm?.name === 'string' ? nfm.name : 'flow';
  const replyBody = typeof nfm?.body === 'string' ? nfm.body : body || 'Respons WhatsApp Flow';
  const responseJsonRaw = typeof nfm?.response_json === 'string' ? nfm.response_json : null;

  let parsedEntries: Array<[string, string]> = [];
  if (responseJsonRaw) {
    try {
      const parsed = JSON.parse(responseJsonRaw) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        parsedEntries = Object.entries(parsed)
          .filter(([k]) => k !== 'flow_token')
          .map(([k, v]) => [k.replace(/_/g, ' '), typeof v === 'string' ? v : JSON.stringify(v)]);
      }
    } catch {
      parsedEntries = [];
    }
  }

  return (
    <div className="space-y-2 min-w-[220px] max-w-[320px]">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--wa-green)]">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>Respons Flow ({replyName})</span>
      </div>

      <p className="text-[13.5px] text-[var(--wa-text-primary)]">{replyBody}</p>

      {parsedEntries.length > 0 && (
        <div className="rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-[var(--wa-border)]/70 p-2.5 space-y-1.5">
          {parsedEntries.slice(0, expanded ? parsedEntries.length : 3).map(([k, v]) => (
            <div key={k} className="flex flex-col text-xs">
              <span className="text-[var(--wa-text-secondary)] capitalize">{k}</span>
              <span className="font-medium text-[var(--wa-text-primary)] break-words">{v}</span>
            </div>
          ))}
          {parsedEntries.length > 3 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wa-green)] pt-1 cursor-pointer"
            >
              {expanded ? (
                <>
                  Ringkas <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Lihat {parsedEntries.length - 3} field lainnya <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
