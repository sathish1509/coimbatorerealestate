import { IS_MOCK_MODE } from '@/shared/config/env';
import { USER_ROLES } from '@/shared/config/constants';
import { VIEW_DEDUPE_MINUTES } from '@/shared/config/timing';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { mockStore } from '@/shared/services/mockStore';

const DEDUPE_MS = VIEW_DEDUPE_MINUTES * 60 * 1000;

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
};

export const propertyViewService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockViewImpl : realViewImpl;
