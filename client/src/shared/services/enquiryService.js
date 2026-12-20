import { IS_MOCK_MODE } from '@/shared/config/env';
import { ENQUIRY_TYPES } from '@/shared/config/constants';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { mockStore } from '@/shared/services/mockStore';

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
      .filter((e) => e.user_id === userId);
    return { data: mine, error: null };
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
};

export const enquiryService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockEnquiryImpl : realEnquiryImpl;
