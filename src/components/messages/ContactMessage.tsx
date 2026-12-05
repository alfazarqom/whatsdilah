import { Phone, UserRound } from 'lucide-react';
import type { Json } from '@/src/types/database.types';

interface ContactMessageProps {
  body: string | null;
  rawMessage: Json | null;
}

export function ContactMessage({ body, rawMessage }: ContactMessageProps) {
  const rawObj =
    rawMessage && typeof rawMessage === 'object' && !Array.isArray(rawMessage)
      ? (rawMessage as Record<string, unknown>)
      : null;

  const contactsRaw = Array.isArray(rawObj?.contacts) ? rawObj.contacts : [];
  const contacts = contactsRaw.filter(
    (c): c is Record<string, unknown> => !!c && typeof c === 'object' && !Array.isArray(c)
  );

  if (!contacts.length) {
    return (
      <div className="flex items-center gap-2.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-[var(--wa-border)]/70 p-2.5 min-w-[200px]">
        <UserRound className="h-5 w-5 text-[var(--wa-green)] shrink-0" />
        <span className="text-sm text-[var(--wa-text-primary)]">{body || 'Kartu Kontak'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-2 min-w-[220px] max-w-[290px]">
      {contacts.map((contact, idx) => {
        const nameObj =
          contact.name && typeof contact.name === 'object' && !Array.isArray(contact.name)
            ? (contact.name as Record<string, unknown>)
            : null;
        const formattedName =
          (typeof nameObj?.formatted_name === 'string' && nameObj.formatted_name) ||
          [nameObj?.first_name, nameObj?.last_name].filter(Boolean).join(' ') ||
          'Kontak';
        const phones = Array.isArray(contact.phones) ? contact.phones : [];
        const firstPhone =
          phones[0] && typeof phones[0] === 'object' && !Array.isArray(phones[0])
            ? String((phones[0] as Record<string, unknown>).phone || '')
            : '';
        const org =
          contact.org && typeof contact.org === 'object' && !Array.isArray(contact.org)
            ? (contact.org as Record<string, unknown>)
            : null;
        const company = typeof org?.company === 'string' ? org.company : '';

        return (
          <div
            key={idx}
            className="rounded-lg bg-black/[0.04] dark:bg-white/[0.06] border border-[var(--wa-border)]/70 p-3 flex items-center gap-3"
          >
            <div className="h-10 w-10 rounded-full bg-[var(--wa-green)]/15 text-[var(--wa-green)] flex items-center justify-center shrink-0">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-[var(--wa-text-primary)] truncate">
                {formattedName}
              </p>
              {company && (
                <p className="text-xs text-[var(--wa-text-secondary)] truncate">{company}</p>
              )}
              {firstPhone && (
                <p className="text-xs font-mono-tabular text-[var(--wa-text-secondary)] flex items-center gap-1 mt-0.5 truncate">
                  <Phone className="h-3 w-3 shrink-0" />
                  {firstPhone}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
