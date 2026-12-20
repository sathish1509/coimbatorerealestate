import { IS_MOCK_MODE } from '@/shared/config/env';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { adminMockStore } from '@/apps/admin/services/adminMockStore';

function splitAdminPatch(patch) {
  const { internal_notes, next_follow_up_date, ...enquiryPatch } = patch;
  const adminPatch = {};
  if (internal_notes !== undefined) adminPatch.internal_notes = internal_notes;
  if (next_follow_up_date !== undefined) adminPatch.next_follow_up_date = next_follow_up_date;
  return { enquiryPatch, adminPatch };
}

const mockEnquiryImpl = {
  async listAllAdmin() {
    const adminMap = adminMockStore.getEnquiryAdminData();
    const list = adminMockStore.getEnquiries().map((e) => ({
      ...e,
      internal_notes: adminMap[e.id]?.internal_notes ?? null,
      next_follow_up_date: adminMap[e.id]?.next_follow_up_date ?? null,
    }));
    return { data: list, error: null };
  },
  async updateAdmin(id, patch) {
    const { enquiryPatch, adminPatch } = splitAdminPatch(patch);
    if (Object.keys(enquiryPatch).length > 0) {
      adminMockStore.setEnquiries(
        adminMockStore.getEnquiries().map((e) => (e.id === id ? { ...e, ...enquiryPatch } : e))
      );
    }
    if (Object.keys(adminPatch).length > 0) {
      const adminMap = adminMockStore.getEnquiryAdminData();
      adminMap[id] = {
        ...(adminMap[id] || {}),
        enquiry_id: id,
        ...adminPatch,
        updated_at: new Date().toISOString(),
      };
      adminMockStore.setEnquiryAdminData(adminMap);
    }
    return { error: null };
  },
};

const realEnquiryImpl = {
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

export const adminEnquiryService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockEnquiryImpl : realEnquiryImpl;

