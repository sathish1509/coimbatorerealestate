import { IS_MOCK_MODE } from '@/shared/config/env';
import { DEFAULT_BUSINESS } from '@/shared/config/business';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { mockStore } from '@/shared/services/mockStore';

const mockSettingsImpl = {
  async get() {
    return { data: mockStore.getSettings(), error: null };
  },
};

const realSettingsImpl = {
  async get() {
    if (!supabaseClient) return { data: DEFAULT_BUSINESS, error: null };
    const { data, error } = await supabaseClient
      .from('business_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    return { data: data || DEFAULT_BUSINESS, error };
  },
};

export const settingsService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockSettingsImpl : realSettingsImpl;
