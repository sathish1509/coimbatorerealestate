import { IS_MOCK_MODE } from '@/config/env';
import { ENQUIRY_TYPES } from '@/config/constants';
import { supabaseClient } from '@/lib/supabaseClient';
import { mockStore } from '@/services/mockStore';

function splitAdminPatch(patch) {
  const { internal_notes, next_follow_up_date, ...enquiryPatch } = patch;
  const adminPatch = {};
  if (internal_notes !== undefined) adminPatch.internal_notes = internal_notes;
  if (next_follow_up_date !== undefined) adminPatch.next_follow_up_date = next_follow_up_date;
  return { enquiryPatch, adminPatch };
}

const mockEnquiryImpl = {
  async create(payload) {
    const all = mockStore.getEnquiries();
    const enquiryType = payload.enquiry_type || ENQUIRY_TYPES.GENERAL;

    if (enquiryType === ENQUIRY_TYPES.LOCATION_REQUEST && payload.user_id && payload.property_id) {
      const existing = all.find(
        (e) =>
          e.enquiry_type === ENQUIRY_TYPES.LOCATION_REQUEST &&
          e.user_id === payload.user_id &&
          e.property_id === payload.property_id
      );
      if (existing) {
        return { data: existing, error: null, duplicate: true };
      }
    }

    const newEnq = {
      ...payload,
      enquiry_type: enquiryType,
      id: `mock-enq-${Date.now()}`,
      status: 'New',
      visit_date: null,
      visit_time: null,
      created_at: new Date().toISOString(),
    };
    mockStore.setEnquiries([newEnq, ...all]);
    return { data: newEnq, error: null };
  },
  async listMine(userId) {
    if (!userId) return { data: [], error: null };
    const mine = mockStore
      .getEnquiries()
      .filter((e) => e.user_id === userId)
      .map(({ internal_notes: _n, next_follow_up_date: _f, ...safe }) => safe);
    return { data: mine, error: null };
  },
  async listAllAdmin() {
    const adminMap = mockStore.getEnquiryAdminData();
    const list = mockStore.getEnquiries().map((e) => ({
      ...e,
      internal_notes: adminMap[e.id]?.internal_notes ?? null,
      next_follow_up_date: adminMap[e.id]?.next_follow_up_date ?? null,
    }));
    return { data: list, error: null };
  },
  async updateAdmin(id, patch) {
    const { enquiryPatch, adminPatch } = splitAdminPatch(patch);
    if (Object.keys(enquiryPatch).length > 0) {
      mockStore.setEnquiries(
        mockStore.getEnquiries().map((e) => (e.id === id ? { ...e, ...enquiryPatch } : e))
      );
    }
    if (Object.keys(adminPatch).length > 0) {
      const adminMap = mockStore.getEnquiryAdminData();
      adminMap[id] = {
        ...(adminMap[id] || {}),
        enquiry_id: id,
        ...adminPatch,
        updated_at: new Date().toISOString(),
      };
      mockStore.setEnquiryAdminData(adminMap);
    }
    return { error: null };
  },
};

const realEnquiryImpl = {
  async create(payload) {
    if (!supabaseClient) return { data: null, error: { message: 'Supabase not configured.' } };
    const enquiryType = payload.enquiry_type || ENQUIRY_TYPES.GENERAL;
    const { data, error } = await supabaseClient
      .from('enquiries')
      .insert({ ...payload, enquiry_type: enquiryType, status: 'New' })
      .select()
      .single();

    if (error && error.code === '23505' && enquiryType === ENQUIRY_TYPES.LOCATION_REQUEST) {
      return { data: null, error: null, duplicate: true };
    }
    return { data, error };
  },
  async listMine(userId) {
    if (!userId) return { data: [], error: null };
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient
      .from('customer_enquiries')
      .select('*')
      .order('created_at', { ascending: false });
    return { data: data || [], error };
  },
  async listAllAdmin() {
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient
      .from('enquiries')
      .select('*, enquiry_admin_data(internal_notes, next_follow_up_date, updated_at)')
      .order('created_at', { ascending: false });
    const mapped = (data || []).map((row) => ({
      ...row,
      internal_notes: row.enquiry_admin_data?.internal_notes ?? null,
      next_follow_up_date: row.enquiry_admin_data?.next_follow_up_date ?? null,
    }));
    return { data: mapped, error };
  },
  async updateAdmin(id, patch) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    const { enquiryPatch, adminPatch } = splitAdminPatch(patch);

    if (Object.keys(enquiryPatch).length > 0) {
      const { error } = await supabaseClient.rpc('admin_update_enquiry', {
        p_id: id,
        p_status: enquiryPatch.status ?? null,
        p_visit_date: enquiryPatch.visit_date ?? null,
        p_clear_visit_date: enquiryPatch.visit_date === null,
        p_visit_time: enquiryPatch.visit_time ?? null,
        p_clear_visit_time: enquiryPatch.visit_time === null,
      });
      if (error) return { error };
    }

    if (Object.keys(adminPatch).length > 0) {
      const { error } = await supabaseClient.from('enquiry_admin_data').upsert(
        {
          enquiry_id: id,
          ...adminPatch,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'enquiry_id' }
      );
      if (error) return { error };
    }

    return { error: null };
  },
};

export const enquiryService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockEnquiryImpl : realEnquiryImpl;
