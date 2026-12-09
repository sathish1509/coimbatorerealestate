import { IS_MOCK_MODE } from '@/config/env';
import { STORAGE_BUCKET, USER_ROLES } from '@/config/constants';
import { supabaseClient } from '@/lib/supabaseClient';
import { mockStore } from '@/services/mockStore';

const DEDUPE_MS = 60 * 60 * 1000;

const mockViewImpl = {
  async recordView(propertyId, source = null, userId = null, role = null) {
    if (!userId || role === USER_ROLES.ADMIN) return { recorded: false, error: null };
    const prop = mockStore.getProperties().find((p) => p.id === propertyId && p.is_published);
    if (!prop) return { recorded: false, error: { message: 'Property is not published' } };

    const views = mockStore.getPropertyViews();
    const cutoff = Date.now() - DEDUPE_MS;
    const duplicate = views.some(
      (v) =>
        v.user_id === userId &&
        v.property_id === propertyId &&
        new Date(v.viewed_at).getTime() > cutoff
    );
    if (duplicate) return { recorded: false, error: null };

    const next = [
      {
        id: `mock-view-${Date.now()}`,
        user_id: userId,
        property_id: propertyId,
        viewed_at: new Date().toISOString(),
        source: ['list', 'whatsapp_link', 'saved'].includes(source) ? source : null,
      },
      ...views,
    ];
    mockStore.setPropertyViews(next);
    return { recorded: true, error: null };
  },

  async listAdminReport() {
    if (mockStore.getSession()?.role !== USER_ROLES.ADMIN) {
      return { data: [], error: { message: 'Admin access required.' } };
    }
    const profiles = mockStore.getProfiles();
    const savedMap = mockStore.getSavedMap();
    const rows = mockStore.getPropertyViews().map((v) => ({
      ...v,
      viewer_name: profiles[v.user_id]?.name || 'Customer',
      viewer_phone: profiles[v.user_id]?.phone || '',
      is_saved: (savedMap[v.user_id] || []).includes(v.property_id),
    }));
    return { data: rows, error: null };
  },
};

const realViewImpl = {
  async recordView(propertyId, source = null, userId = null, role = null) {
    if (!userId || role === USER_ROLES.ADMIN || !supabaseClient) {
      return { recorded: false, error: null };
    }
    const safeSource = ['list', 'whatsapp_link', 'saved'].includes(source) ? source : null;
    const { data, error } = await supabaseClient.rpc('record_property_view', {
      p_property_id: propertyId,
      p_source: safeSource,
    });
    return { recorded: Boolean(data), error };
  },

  async listAdminReport() {
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient.rpc('admin_get_land_views_report');
    return { data: data || [], error };
  },
};

export const propertyViewService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockViewImpl : realViewImpl;

// Keep unused imports referenced cleanly if needed in future storage expansions
void STORAGE_BUCKET;

