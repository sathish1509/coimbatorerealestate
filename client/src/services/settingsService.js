import { IS_MOCK_MODE } from '@/config/env';
import { DEFAULT_BUSINESS } from '@/config/business';
import { supabaseClient } from '@/lib/supabaseClient';
import { mockStore } from '@/services/mockStore';

const mockSettingsImpl = {
  async get() {
    return { data: mockStore.getSettings(), error: null };
  },
  async update(patch) {
    const next = { ...mockStore.getSettings(), ...patch };
    mockStore.setSettings(next);
    return { data: next, error: null };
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
  async update(patch) {
    if (!supabaseClient) return { data: null, error: { message: 'Supabase not configured.' } };
    return supabaseClient
      .from('business_settings')
      .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'id' })
      .select()
      .single();
  },
};

export const settingsService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockSettingsImpl : realSettingsImpl;
