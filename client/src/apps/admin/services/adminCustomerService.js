import { IS_MOCK_MODE } from '@/shared/config/env';
import { USER_ROLES } from '@/shared/config/constants';
import { computeCustomerLastActivity } from '@/shared/lib/customerActivity';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { adminMockStore as mockStore } from '@/apps/admin/services/adminMockStore';

const mockAdminCustomerImpl = {
  async listAdminCustomers({
    search = '',
    purpose = 'all',
    tag = 'all',
    hasOpenEnquiry = false,
    noEnquiry = false,
    followUpDue = false,
    sort = 'last_activity',
    limit = 20,
    offset = 0,
  } = {}) {
    if (mockStore.getSession()?.role !== USER_ROLES.ADMIN) {
      return { data: [], totalCount: 0, error: { message: 'Admin access required.' } };
    }
    const profiles = mockStore.getProfiles();
    const adminMap = mockStore.getCustomerAdminData();
    const enquiries = mockStore.getEnquiries();
    const savedMap = mockStore.getSavedMap();
    const views = mockStore.getPropertyViews();
    const todayStr = new Date().toISOString().slice(0, 10);

    const base = Object.values(profiles).map((p) => {
      const custEnqs = enquiries.filter((e) => e.user_id === p.id);
      const openEnqs = custEnqs.filter(
        (e) => !['Closed', 'Rejected', 'Listed'].includes(e.status)
      );
      const savedList = savedMap[p.id] || [];
      const custViews = views.filter((v) => v.user_id === p.id);

      const lastEnquiryAt = custEnqs.map((e) => e.created_at).sort().slice(-1)[0] || null;
      const lastViewAt = custViews.map((v) => v.viewed_at).sort().slice(-1)[0] || null;
      const lastActivity = computeCustomerLastActivity({
        joinedAt: p.created_at,
        lastEnquiryAt,
        lastSavedAt: null,
        lastViewAt,
      });
      const admin = adminMap[p.id] || {};

      return {
        ...p,
        tag: admin.tag || 'none',
        notes: admin.notes || '',
        next_follow_up_date: admin.next_follow_up_date || null,
        enquiries_count: custEnqs.length,
        open_enquiries_count: openEnqs.length,
        saved_count: savedList.length,
        last_activity_at: lastActivity,
      };
    });

    const q = search.trim().toLowerCase();
    const filtered = base.filter((c) => {
      if (q) {
        const matchName = String(c.name || '').toLowerCase().includes(q);
        const matchPhone = String(c.phone || '').toLowerCase().includes(q);
        if (!matchName && !matchPhone) return false;
      }
      if (purpose && purpose !== 'all' && c.purpose !== purpose) return false;
      if (tag && tag !== 'all' && (c.tag || 'none') !== tag) return false;
      if (hasOpenEnquiry && !(c.open_enquiries_count > 0)) return false;
      if (noEnquiry && c.enquiries_count > 0) return false;
      if (followUpDue && !(c.next_follow_up_date && c.next_follow_up_date <= todayStr)) {
        return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const key = sort === 'joined' ? 'created_at' : 'last_activity_at';
      return String(b[key] || '').localeCompare(String(a[key] || ''));
    });

    const paged = filtered.slice(offset, offset + limit);
    return { data: paged, totalCount: filtered.length, error: null };
  },
  async getCustomerSaved(userId) {
    if (mockStore.getSession()?.role !== USER_ROLES.ADMIN) {
      return { data: [], error: { message: 'Admin access required.' } };
    }
    const ids = mockStore.getSavedMap()[userId] || [];
    return {
      data: ids.map((property_id) => ({ property_id, created_at: new Date().toISOString() })),
      error: null,
    };
  },
  async saveCustomerAdminData(userId, patch) {
    if (mockStore.getSession()?.role !== USER_ROLES.ADMIN) {
      return { error: { message: 'Admin access required.' } };
    }
    const map = mockStore.getCustomerAdminData();
    map[userId] = {
      ...(map[userId] || {}),
      user_id: userId,
      tag: patch.tag || 'none',
      notes: patch.notes ?? '',
      next_follow_up_date: patch.next_follow_up_date || null,
      updated_at: new Date().toISOString(),
    };
    mockStore.setCustomerAdminData(map);
    return { error: null };
  },
  async anonymiseCustomer(userId) {
    if (mockStore.getSession()?.role !== USER_ROLES.ADMIN) {
      return { error: { message: 'Admin access required.' } };
    }
    const enqIds = new Set(
      mockStore.getEnquiries().filter((e) => e.user_id === userId).map((e) => e.id)
    );
    const enqAdmin = mockStore.getEnquiryAdminData();
    enqIds.forEach((eid) => {
      if (enqAdmin[eid]) enqAdmin[eid] = { ...enqAdmin[eid], internal_notes: null };
    });
    mockStore.setEnquiryAdminData(enqAdmin);

    mockStore.setEnquiries(
      mockStore.getEnquiries().map((e) =>
        e.user_id === userId
          ? {
              ...e,
              user_id: null,
              customer_name: 'Deleted customer',
              phone: 'Deleted customer',
              email: null,
              message: null,
              sell_location: null,
              sell_area: null,
              sell_expected_price: null,
              budget: null,
            }
          : e
      )
    );
    mockStore.setPropertyViews(mockStore.getPropertyViews().filter((v) => v.user_id !== userId));
    const saved = mockStore.getSavedMap();
    delete saved[userId];
    mockStore.setSavedMap(saved);
    const profiles = mockStore.getProfiles();
    delete profiles[userId];
    mockStore.setProfiles(profiles);
    const adminMap = mockStore.getCustomerAdminData();
    delete adminMap[userId];
    mockStore.setCustomerAdminData(adminMap);
    return { error: null };
  },
};

const realAdminCustomerImpl = {
  async listAdminCustomers({
    search = '',
    purpose = 'all',
    tag = 'all',
    hasOpenEnquiry = false,
    noEnquiry = false,
    followUpDue = false,
    sort = 'last_activity',
    limit = 20,
    offset = 0,
  } = {}) {
    if (!supabaseClient) return { data: [], totalCount: 0, error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient.rpc('admin_list_customers', {
      p_search: search || null,
      p_purpose: purpose || 'all',
      p_tag: tag || 'all',
      p_has_open_enquiry: Boolean(hasOpenEnquiry),
      p_no_enquiry: Boolean(noEnquiry),
      p_follow_up_due: Boolean(followUpDue),
      p_sort: sort || 'last_activity',
      p_limit: limit,
      p_offset: offset,
    });
    return {
      data: data || [],
      totalCount: Number(data?.[0]?.total_count ?? 0),
      error,
    };
  },
  async getCustomerSaved(userId) {
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient.rpc('admin_get_customer_saved', {
      p_user_id: userId,
    });
    return { data: data || [], error };
  },
  async saveCustomerAdminData(userId, patch) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    return supabaseClient.from('customer_admin_data').upsert(
      {
        user_id: userId,
        tag: patch.tag || 'none',
        notes: patch.notes ?? null,
        next_follow_up_date: patch.next_follow_up_date || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
  },
  async anonymiseCustomer(userId) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    return supabaseClient.rpc('admin_anonymise_customer', { p_user_id: userId });
  },
};

export const adminCustomerService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockAdminCustomerImpl : realAdminCustomerImpl;
