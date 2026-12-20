import { IS_MOCK_MODE } from '@/shared/config/env';
import { USER_ROLES } from '@/shared/config/constants';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { adminMockStore } from '@/apps/admin/services/adminMockStore';

const mockViewImpl = {
  async listAdminReport() {
    if (adminMockStore.getSession()?.role !== USER_ROLES.ADMIN) {
      return { data: [], error: { message: 'Admin access required.' } };
    }
    const profiles = adminMockStore.getProfiles();
    const savedMap = adminMockStore.getSavedMap();
    const rows = adminMockStore.getPropertyViews().map((v) => ({
      ...v,
      viewer_name: profiles[v.user_id]?.name || 'Customer',
      viewer_phone: profiles[v.user_id]?.phone || '',
      is_saved: (savedMap[v.user_id] || []).includes(v.property_id),
    }));
    return { data: rows, error: null };
  },
};

const realViewImpl = {
  async listAdminReport() {
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient.rpc('admin_get_land_views_report');
    return { data: data || [], error };
  },
};

export const adminViewService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockViewImpl : realViewImpl;

