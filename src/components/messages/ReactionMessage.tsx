import type { Json } from '@/src/types/database.types';

interface ReactionMessageProps {
  body: string | null;
  contextMessageId: string | null;
  rawMessage: Json | null;
}

export function ReactionMessage({ body, contextMessageId, rawMessage }: ReactionMessageProps) {
  const rawObj =
    rawMessage && typeof rawMessage === 'object' && !Array.isArray(rawMessage)
      ? (rawMessage as Record<string, unknown>)
      : null;
  const reactionObj =
    rawObj?.reaction && typeof rawObj.reaction === 'object' && !Array.isArray(rawObj.reaction)
      ? (rawObj.reaction as Record<string, unknown>)
      : null;

  const emoji =
    (typeof reactionObj?.emoji === 'string' && reactionObj.emoji) || body || '👍';
  const targetId =
    (typeof reactionObj?.message_id === 'string' && reactionObj.message_id) || contextMessageId;

  return (
    <div className="flex items-center gap-2 py-0.5">
      <span className="text-xl leading-none" role="img" aria-label="Reaksi">
        {emoji || 'Reaksi dihapus'}
      </span>
      <span className="text-xs text-[var(--wa-text-secondary)]">
        Reaksi {targetId ? `ke pesan ${targetId.slice(0, 12)}…` : ''}
      </span>
    </div>
  );
}
