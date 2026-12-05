export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface AfdilaConversationRow {
  id: string;
  wa_id: string;
  display_name: string | null;
  last_message_preview: string | null;
  last_message_at: string | null;
  unread_count: number;
  created_at: string;
  updated_at: string;
}

export interface AfdilaMessageRow {
  id: string;
  conversation_id: string;
  wamid: string | null;
  direction: 'inbound' | 'outbound';
  message_type: string;
  body: string | null;
  status: string;
  sent_at: string | null;
  created_at: string;
  received_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  media_id: string | null;
  mime_type: string | null;
  file_name: string | null;
  media_size: number | null;
  caption: string | null;
  interactive_data: Json | null;
  context_message_id: string | null;
  error_code: string | null;
  error_message: string | null;
  raw_message: Json | null;
  status_updated_at: string | null;
}

export interface Database {
  public: {
    Tables: {
      afdila_conversations: {
        Row: AfdilaConversationRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      afdila_messages: {
        Row: AfdilaMessageRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'afdila_messages_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'afdila_conversations';
            referencedColumns: ['id'];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
