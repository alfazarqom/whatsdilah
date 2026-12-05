import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/src/types/database.types';

export const SUPABASE_URL = 'https://mvwflakurihhakdrlteg.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_nGBEVnx4ZFHEe-ne3SzeOw_y3Lpt4nd';

export const EDGE_FUNCTIONS = {
  SEND_MESSAGE: `${SUPABASE_URL}/functions/v1/afdila-send-message`,
  INTERAKTIF: `${SUPABASE_URL}/functions/v1/afdila-interaktif`,
  PUSH_SUBSCRIBE: `${SUPABASE_URL}/functions/v1/afdila-push-subscribe`,
} as const;

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});
