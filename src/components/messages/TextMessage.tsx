import React from 'react';

interface TextMessageProps {
  body: string | null;
}

const URL_REGEX = /(https?:\/\/[^\s<>"']+)/g;

export function TextMessage({ body }: TextMessageProps) {
  const text = body || '';
  if (!text) {
    return <span className="italic text-[var(--wa-text-secondary)] text-sm">(Pesan kosong)</span>;
  }

  const parts = text.split(URL_REGEX);

  return (
    <p className="text-[14.5px] leading-[1.45] text-[var(--wa-text-primary)] whitespace-pre-wrap break-words">
      {parts.map((part, idx) => {
        if (/^https?:\/\//.test(part)) {
          return (
            <a
              key={idx}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#027eb5] dark:text-[#53bdeb] underline underline-offset-2 break-all hover:opacity-80"
            >
              {part}
            </a>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </p>
  );
}
