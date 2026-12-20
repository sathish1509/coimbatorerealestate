import { mockStore } from '@/shared/services/mockStore';

const ADMIN_KEYS = {
  privateLocations: 'sl_mock_private_locations_v2',
  privateDetails: 'sl_mock_private_details_v2',
  priceHistory: 'sl_mock_price_history_v1',
  enquiryAdminData: 'sl_mock_enquiry_admin_data_v1',
  customerAdminData: 'sl_mock_customer_admin_data_v1',
  session: 'sl_admin_mock_session_v2',
  mfa: 'sl_admin_mock_mfa_v1',
};

const SEED_PRIVATE_DETAILS = {
  'mock-prop-1': {
    property_id: 'mock-prop-1',
    owner_name: 'Senthil Kumar',
    owner_phone: '+919843011111',
    survey_number: '245/2A',
    subdivision: '2A1',
    commission_terms: '2% on final sale price',
    min_acceptable_price: 4000000,
    internal_notes: 'Owner prefers morning site visits. Original deed verified at Gandhipuram SRO.',
    sold_date: null,
    final_price: null,
    updated_at: '2026-11-28T09:00:00.000Z',
  },
  'mock-prop-2': {
    property_id: 'mock-prop-2',
    owner_name: 'Lakshmi Narayanan',
    owner_phone: '+919842222222',
    survey_number: '118/4B',
    subdivision: '4B2',
    commission_terms: '2% buyer + 1% seller',
    min_acceptable_price: 7100000,
    internal_notes: 'Token discussion ongoing with two families.',
    sold_date: null,
    final_price: null,
    updated_at: '2026-10-10T09:00:00.000Z',
  },
  'mock-prop-3': {
    property_id: 'mock-prop-3',
    owner_name: 'Palanisamy Gounder',
    owner_phone: '+919789433333',
    survey_number: '88/1C',
    subdivision: '1C',
    commission_terms: 'Flat ₹1,00,000',
    min_acceptable_price: 4600000,
    internal_notes: 'Registered at Kinathukadavu SRO.',
    sold_date: '2026-11-18',
    final_price: 4700000,
    updated_at: '2026-11-18T09:00:00.000Z',
  },
};

const SEED_PRIVATE_LOCATIONS = {
  'mock-prop-1': {
    property_id: 'mock-prop-1',
    latitude: '11.0797',
    longitude: '77.0046',
    map_link: 'https://www.google.com/maps/dir/?api=1&destination=11.0797,77.0046',
    map_embed_url: '',
  },
  'mock-prop-2': {
    property_id: 'mock-prop-2',
    latitude: '11.0247',
    longitude: '76.9016',
    map_link: 'https://www.google.com/maps/dir/?api=1&destination=11.0247,76.9016',
    map_embed_url: '',
  },
  'mock-prop-3': {
    property_id: 'mock-prop-3',
    latitude: '10.8242',
    longitude: '77.0185',
    map_link: 'https://www.google.com/maps/dir/?api=1&destination=10.8242,77.0185',
    map_embed_url: '',
  },
};

const SEED_PRICE_HISTORY = [
  {
    id: 'mock-ph-1',
    property_id: 'mock-prop-1',
    old_price_per_unit: 825000,
    new_price_per_unit: 850000,
    changed_by: 'mock-admin',
    changed_at: '2026-11-20T10:30:00.000Z',
  },
];

const SEED_ENQUIRY_ADMIN_DATA = {
  'mock-enq-1': {
    enquiry_id: 'mock-enq-1',
    next_follow_up_date: '2026-12-02',
    internal_notes: 'Seller has original parent deed ready.',
  },
  'mock-enq-2': {
    enquiry_id: 'mock-enq-2',
    next_follow_up_date: '2026-11-29',
    internal_notes: 'Prefers east-facing corner.',
  },
};

const SEED_CUSTOMER_ADMIN_DATA = {
  'mock-cust-1': {
    user_id: 'mock-cust-1',
    tag: 'warm',
    notes: 'Selling 10 cent Neelambur plot; parent deed ready.',
    next_follow_up_date: '2026-12-02',
    updated_at: '2026-12-01T10:00:00.000Z',
  },
  'mock-cust-2': {
    user_id: 'mock-cust-2',
    tag: 'hot',
    notes: 'Prefers east-facing corner plot in Vadavalli.',
    next_follow_up_date: '2026-12-08',
    updated_at: '2026-12-02T10:00:00.000Z',
  },
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

export const adminMockStore = {
  ...mockStore,
  getSession() {
    return read(ADMIN_KEYS.session, null);
  },
  setSession(session) {
    if (session) write(ADMIN_KEYS.session, session);
    else localStorage.removeItem(ADMIN_KEYS.session);
  },
  getMfaState() {
    return read(ADMIN_KEYS.mfa, { enabled: false, factorId: null, verified: false });
  },
  setMfaState(state) {
    write(ADMIN_KEYS.mfa, state);
  },
  getPrivateLocations() {
    const data = read(ADMIN_KEYS.privateLocations, null);
    if (!data) {
      write(ADMIN_KEYS.privateLocations, SEED_PRIVATE_LOCATIONS);
      return SEED_PRIVATE_LOCATIONS;
    }
    return data;
  },
  setPrivateLocations(map) {
    write(ADMIN_KEYS.privateLocations, map);
  },
  getPrivateDetails() {
    const data = read(ADMIN_KEYS.privateDetails, null);
    if (!data) {
      write(ADMIN_KEYS.privateDetails, SEED_PRIVATE_DETAILS);
      return SEED_PRIVATE_DETAILS;
    }
    return data;
  },
  setPrivateDetails(map) {
    write(ADMIN_KEYS.privateDetails, map);
  },
  getPriceHistory() {
    const data = read(ADMIN_KEYS.priceHistory, null);
    if (!data) {
      write(ADMIN_KEYS.priceHistory, SEED_PRICE_HISTORY);
      return SEED_PRICE_HISTORY;
    }
    return data;
  },
  setPriceHistory(list) {
    write(ADMIN_KEYS.priceHistory, list);
  },
  getEnquiryAdminData() {
    const data = read(ADMIN_KEYS.enquiryAdminData, null);
    if (!data) {
      write(ADMIN_KEYS.enquiryAdminData, SEED_ENQUIRY_ADMIN_DATA);
      return SEED_ENQUIRY_ADMIN_DATA;
    }
    return data;
  },
  setEnquiryAdminData(map) {
    write(ADMIN_KEYS.enquiryAdminData, map);
  },
  getCustomerAdminData() {
    const data = read(ADMIN_KEYS.customerAdminData, null);
    if (!data) {
      write(ADMIN_KEYS.customerAdminData, SEED_CUSTOMER_ADMIN_DATA);
      return SEED_CUSTOMER_ADMIN_DATA;
    }
    return data;
  },
  setCustomerAdminData(map) {
    write(ADMIN_KEYS.customerAdminData, map);
  },
};

