import type { AfdilaMessageRow } from './database.types';

export type OutboundMessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
export type MessageStatusType = OutboundMessageStatus | 'received';

export type SupportedSendMessageType =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'sticker'
  | 'template'
  | 'interactive'
  | 'location'
  | 'contacts'
  | 'reaction';

export type InteractiveSubtype =
  | 'button'
  | 'list'
  | 'product'
  | 'product_list'
  | 'location_request_message'
  | 'flow';

export interface InteractiveReplyButton {
  type: 'reply';
  reply: {
    id: string;
    title: string;
  };
}

export interface InteractiveListRow {
  id: string;
  title: string;
  description?: string;
}

export interface InteractiveListSection {
  title?: string;
  rows: InteractiveListRow[];
}

export interface InteractiveProductSection {
  title?: string;
  product_items: Array<{ product_retailer_id: string }>;
}

export type OutboundInteractivePayload =
  | {
      type: 'button';
      header?: { type: 'text'; text: string };
      body: { text: string };
      footer?: { text: string };
      action: {
        buttons: InteractiveReplyButton[];
      };
    }
  | {
      type: 'list';
      header?: { type: 'text'; text: string };
      body: { text: string };
      footer?: { text: string };
      action: {
        button: string;
        sections: InteractiveListSection[];
      };
    }
  | {
      type: 'product';
      body?: { text: string };
      footer?: { text: string };
      action: {
        catalog_id: string;
        product_retailer_id: string;
      };
    }
  | {
      type: 'product_list';
      header: { type: 'text'; text: string };
      body: { text: string };
      footer?: { text: string };
      action: {
        catalog_id: string;
        sections: InteractiveProductSection[];
      };
    }
  | {
      type: 'location_request_message';
      body: { text: string };
      action: {
        name: 'send_location';
      };
    }
  | {
      type: 'flow';
      header?: { type: 'text'; text: string };
      body: { text: string };
      footer?: { text: string };
      action: {
        name: 'flow';
        parameters: {
          flow_message_version: string;
          flow_token: string;
          flow_id: string;
          flow_cta: string;
          flow_action?: 'navigate' | 'data_exchange';
          flow_action_payload?: {
            screen: string;
            data?: Record<string, unknown>;
          };
          mode?: 'draft' | 'published';
        };
      };
    };

export interface OutboundTemplatePayload {
  name: string;
  language: {
    code: string;
  };
  components?: Array<Record<string, unknown>>;
}

export interface LocationData {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
}

export interface ContactCardData {
  name: {
    formatted_name: string;
    first_name?: string;
    last_name?: string;
  };
  phones?: Array<{
    phone: string;
    type?: string;
    wa_id?: string;
  }>;
  emails?: Array<{
    email: string;
    type?: string;
  }>;
  org?: {
    company?: string;
    title?: string;
  };
}

export interface ReactionData {
  message_id: string;
  emoji: string;
}

export interface SendMessageResponse {
  success: boolean;
  message_id?: string;
  wamid?: string | null;
  media_id?: string | null;
  meta?: Record<string, unknown>;
  error?: string;
  details?: string;
}

export interface UIMessage extends AfdilaMessageRow {
  isOptimistic?: boolean;
  clientTempId?: string;
  sortTimeMs: number;
}
