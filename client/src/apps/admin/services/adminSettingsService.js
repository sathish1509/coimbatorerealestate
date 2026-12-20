import { IS_MOCK_MODE } from '@/shared/config/env';
import { DEFAULT_BUSINESS } from '@/shared/config/business';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { adminMockStore } from '@/apps/admin/services/adminMockStore';

const mockSettingsImpl = {
  async get() {
    return { data: adminMockStore.getSettings(), error: null };
  },
  async update(patch) {
    const next = { ...adminMockStore.getSettings(), ...patch };
    adminMockStore.setSettings(next);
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

export const adminSettingsService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockSettingsImpl : realSettingsImpl;

