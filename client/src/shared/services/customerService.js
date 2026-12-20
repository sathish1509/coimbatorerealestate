import { IS_MOCK_MODE } from '@/shared/config/env';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { mockStore } from '@/shared/services/mockStore';

const mockCustomerImpl = {
  async getSavedIds(userId) {
    if (!userId) return { data: [], error: null };
    return { data: mockStore.getSavedMap()[userId] || [], error: null };
  },
  async saveProperty(userId, propertyId) {
    const map = mockStore.getSavedMap();
    const list = map[userId] || [];
    if (!list.includes(propertyId)) {
      map[userId] = [...list, propertyId];
      mockStore.setSavedMap(map);
    }
    return { error: null };
  },
  async removeSavedProperty(userId, propertyId) {
    const map = mockStore.getSavedMap();
    map[userId] = (map[userId] || []).filter((id) => id !== propertyId);
    mockStore.setSavedMap(map);
    return { error: null };
  },
};

const realCustomerImpl = {
  async getSavedIds(userId) {
    if (!userId) return { data: [], error: null };
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient
      .from('saved_properties')
      .select('property_id')
      .eq('user_id', userId);
    return { data: (data || []).map((r) => r.property_id), error };
  },
  async saveProperty(userId, propertyId) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    return supabaseClient
      .from('saved_properties')
      .upsert({ user_id: userId, property_id: propertyId }, { onConflict: 'user_id,property_id' });
  },
  async removeSavedProperty(userId, propertyId) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    return supabaseClient
      .from('saved_properties')
      .delete()
      .eq('user_id', userId)
      .eq('property_id', propertyId);
  },
};

export const customerService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockCustomerImpl : realCustomerImpl;
