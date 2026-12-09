import { createClient } from '@supabase/supabase-js';
import {
  IS_MOCK_MODE,
  IS_SUPABASE_CONFIGURED,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '@/config/env';

if (!IS_MOCK_MODE && !IS_SUPABASE_CONFIGURED) {
  console.error(
    'Supabase environment variables are missing in production. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  );
}

export const supabaseClient = IS_SUPABASE_CONFIGURED
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

