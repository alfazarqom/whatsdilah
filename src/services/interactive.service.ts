import { AppError } from '@/src/lib/errors';
import { callInteraktifEdge } from '@/src/lib/whatsapp-api';
import type {
  OutboundInteractivePayload,
  OutboundTemplatePayload,
  SendMessageResponse,
} from '@/src/types/message.types';

export function validateInteractivePayload(payload: OutboundInteractivePayload): void {
  switch (payload.type) {
    case 'button': {
      if (!payload.body.text.trim()) {
        throw new AppError('edge_function', 'Body text wajib diisi untuk Reply Buttons.', 400);
      }
      const buttons = payload.action.buttons;
      if (!buttons.length || buttons.length > 3) {
        throw new AppError(
          'edge_function',
          'Reply Buttons membutuhkan minimal 1 dan maksimal 3 tombol sesuai aturan Meta.',
          400
        );
      }
      for (const btn of buttons) {
        if (!btn.reply.id.trim() || !btn.reply.title.trim()) {
          throw new AppError('edge_function', 'Setiap tombol harus memiliki ID dan judul.', 400);
        }
        if (btn.reply.title.trim().length > 20) {
          throw new AppError(
            'edge_function',
            'Judul tombol maksimal 20 karakter sesuai batas WhatsApp Cloud API.',
            400
          );
        }
      }
      break;
    }

    case 'list': {
      if (!payload.body.text.trim()) {
        throw new AppError('edge_function', 'Body text wajib diisi untuk List Message.', 400);
      }
      if (!payload.action.button.trim() || payload.action.button.trim().length > 20) {
        throw new AppError(
          'edge_function',
          'Label tombol daftar (action.button) wajib diisi dan maksimal 20 karakter.',
          400
        );
      }
      const totalRows = payload.action.sections.reduce((acc, s) => acc + s.rows.length, 0);
      if (totalRows === 0 || totalRows > 10) {
        throw new AppError(
          'edge_function',
          'List Message harus memiliki total 1 sampai 10 row.',
          400
        );
      }
      for (const section of payload.action.sections) {
        for (const row of section.rows) {
          if (!row.id.trim() || !row.title.trim()) {
            throw new AppError('edge_function', 'Setiap row wajib memiliki ID dan judul.', 400);
          }
          if (row.title.trim().length > 24) {
            throw new AppError('edge_function', 'Judul row maksimal 24 karakter.', 400);
          }
        }
      }
      break;
    }

    case 'product': {
      if (!payload.action.catalog_id.trim() || !payload.action.product_retailer_id.trim()) {
        throw new AppError(
          'edge_function',
          'Catalog ID dan Product Retailer ID wajib diisi.',
          400
        );
      }
      break;
    }

    case 'product_list': {
      if (!payload.header.text.trim() || !payload.body.text.trim()) {
        throw new AppError(
          'edge_function',
          'Header dan Body wajib diisi untuk Multi-Product List.',
          400
        );
      }
      if (!payload.action.catalog_id.trim()) {
        throw new AppError('edge_function', 'Catalog ID wajib diisi.', 400);
      }
      const totalItems = payload.action.sections.reduce(
        (acc, s) => acc + s.product_items.length,
        0
      );
      if (totalItems === 0) {
        throw new AppError('edge_function', 'Minimal 1 item produk harus ditambahkan.', 400);
      }
      break;
    }

    case 'location_request_message': {
      if (!payload.body.text.trim()) {
        throw new AppError('edge_function', 'Body text permintaan lokasi wajib diisi.', 400);
      }
      break;
    }

    case 'flow': {
      const p = payload.action.parameters;
      if (!payload.body.text.trim()) {
        throw new AppError('edge_function', 'Body text pesan Flow wajib diisi.', 400);
      }
      if (!p.flow_id.trim() || !p.flow_token.trim() || !p.flow_cta.trim()) {
        throw new AppError(
          'edge_function',
          'Flow ID, Flow Token, dan Flow CTA wajib diisi.',
          400
        );
      }
      break;
    }
  }
}

export async function sendInteractiveMessage(
  to: string,
  interactive: OutboundInteractivePayload
): Promise<SendMessageResponse> {
  validateInteractivePayload(interactive);
  return callInteraktifEdge({
    to,
    type: 'interactive',
    interactive,
  });
}

export async function sendTemplateMessage(
  to: string,
  template: OutboundTemplatePayload
): Promise<SendMessageResponse> {
  if (!template.name.trim()) {
    throw new AppError('edge_function', 'Nama template WhatsApp wajib diisi.', 400);
  }
  if (!template.language.code.trim()) {
    throw new AppError('edge_function', 'Kode bahasa template (misal: id atau en_US) wajib diisi.', 400);
  }
  return callInteraktifEdge({
    to,
    type: 'template',
    template,
  });
}
