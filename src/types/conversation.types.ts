import type { AfdilaConversationRow } from './database.types';

export type ConversationFilter = 'all' | 'unread';

export interface ConversationViewModel extends AfdilaConversationRow {
  title: string;
  effectiveUnreadCount: number;
  sortTimestamp: string;
}
