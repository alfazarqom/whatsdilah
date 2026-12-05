import { LayoutTemplate } from 'lucide-react';
import type { Json } from '@/src/types/database.types';

interface TemplateMessageProps {
  body: string | null;
  rawMessage: Json | null;
}

export function TemplateMessage({ body, rawMessage }: TemplateMessageProps) {
  const rawObj =
    rawMessage && typeof rawMessage === 'object' && !Array.isArray(rawMessage)
      ? (rawMessage as Record<string, unknown>)
      : null;
  const templateObj =
    rawObj?.template && typeof rawObj.template === 'object' && !Array.isArray(rawObj.template)
      ? (rawObj.template as Record<string, unknown>)
      : null;

  const templateName =
    typeof templateObj?.name === 'string' ? templateObj.name : null;
  const langObj =
    templateObj?.language &&
    typeof templateObj.language === 'object' &&
    !Array.isArray(templateObj.language)
      ? (templateObj.language as Record<string, unknown>)
      : null;
  const langCode = typeof langObj?.code === 'string' ? langObj.code : null;

  return (
    <div className="space-y-1.5 min-w-[200px] max-w-[320px]">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--wa-text-secondary)]">
        <LayoutTemplate className="h-3.5 w-3.5 text-[var(--wa-green)] shrink-0" />
        <span className="truncate">
          {templateName ? `Template: ${templateName}` : 'Pesan Template'}
          {langCode ? ` · ${langCode}` : ''}
        </span>
      </div>
      {body && (
        <p className="text-[14.5px] leading-[1.45] text-[var(--wa-text-primary)] whitespace-pre-wrap break-words">
          {body}
        </p>
      )}
    </div>
  );
}
