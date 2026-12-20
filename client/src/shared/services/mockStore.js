import { DEFAULT_BUSINESS } from '@/shared/config/business';

const KEYS = {
  properties: 'sl_mock_properties_v3',
  enquiries: 'sl_mock_enquiries_v3',
  propertyViews: 'sl_mock_property_views_v1',
  saved: 'sl_mock_saved_v2',
  settings: 'sl_mock_settings_v3',
  session: 'sl_public_mock_session_v2',
  profiles: 'sl_mock_profiles_v2',
};

function svgPlaceholder(title, bg1, bg2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="800" height="600" fill="url(#g)"/>
    <circle cx="660" cy="120" r="70" fill="rgba(250,248,243,0.12)"/>
    <path d="M0 440 Q220 360 440 430 T800 400 L800 600 L0 600 Z" fill="rgba(18,51,42,0.35)"/>
    <text x="48" y="530" fill="#FAF8F3" font-family="Georgia,serif" font-size="34" opacity="0.92">${title}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// DUMMY: Public Coimbatore properties (no coordinates, exact map links, or private owner details)
const SEED_PROPERTIES = [
  {
    id: 'mock-prop-1',
    title: '5 Cent Residential Land',
    slug: '5-cent-residential-saravanampatti',
    description:
      'North-facing 5 cent residential plot in a calm, gated residential pocket of Saravanampatti. Clear title, single-owner patta, and immediate registration ready.',
    location: 'Saravanampatti, Coimbatore',
    landmark: 'Near CHIL SEZ IT Park',
    district: 'Coimbatore',
    pincode: '641035',
    land_area: 5,
    area_unit: 'cent',
    price_per_unit: 850000,
    total_price: 4250000,
    property_type: 'Residential',
    facing: 'north',
    road_access: true,
    road_width_ft: 30,
    is_corner_plot: false,
    plot_dimensions: '40 x 54 ft',
    approval_type: 'dtcp',
    water_status: 'available',
    electricity_status: 'available',
    nearby_facilities: ['IT Park (5 min)', 'CBSE School', 'Bus Stop'],
    price_negotiable: true,
    extra_costs_note: 'Registration and stamp duty extra',
    is_featured: true,
    documents_verified: true,
    documents_verified_on: '2026-11-20',
    patta_available: true,
    ec_checked: true,
    rera_number: 'TN/11/Layout/0012/2025',
    video_url: '',
    status: 'available',
    is_published: true,
    source_enquiry_id: null,
    created_at: '2026-11-28T09:00:00.000Z',
    updated_at: '2026-11-28T09:00:00.000Z',
    property_images: [
      {
        id: 'img-1a',
        image_url: svgPlaceholder('Saravanampatti · 5 Cent Plot', '#7E9A86', '#2F5443'),
        thumb_url: svgPlaceholder('Saravanampatti · 5 Cent Plot', '#7E9A86', '#2F5443'),
        display_order: 0,
      },
      {
        id: 'img-1b',
        image_url: svgPlaceholder('30 ft Tar Road Access', '#A6B79A', '#3E6350'),
        thumb_url: svgPlaceholder('30 ft Tar Road Access', '#A6B79A', '#3E6350'),
        display_order: 1,
      },
    ],
  },
  {
    id: 'mock-prop-2',
    title: '8 Cent Corner Plot',
    slug: '8-cent-corner-plot-vadavalli',
    description:
      'Spacious 8 cent east-north corner plot overlooking the Marudhamalai foothills. Surrounded by newly built independent villas, underground EB cabling, and corporation drinking water pipeline.',
    location: 'Vadavalli, Coimbatore',
    landmark: 'Near Bharathiar University',
    district: 'Coimbatore',
    pincode: '641046',
    land_area: 8,
    area_unit: 'cent',
    price_per_unit: 925000,
    total_price: 7400000,
    property_type: 'Residential',
    facing: 'north_east',
    road_access: true,
    road_width_ft: 40,
    is_corner_plot: true,
    plot_dimensions: '60 x 58 ft',
    approval_type: 'dtcp',
    water_status: 'available',
    electricity_status: 'available',
    nearby_facilities: ['University (3 min)', 'Supermarket', 'Hospital'],
    price_negotiable: false,
    extra_costs_note: 'Registration and legal documentation extra',
    is_featured: true,
    documents_verified: true,
    documents_verified_on: '2026-04-10',
    patta_available: true,
    ec_checked: true,
    rera_number: null,
    video_url: '',
    status: 'under_negotiation',
    is_published: true,
    source_enquiry_id: null,
    created_at: '2026-10-10T09:00:00.000Z',
    updated_at: '2026-10-10T09:00:00.000Z',
    property_images: [
      {
        id: 'img-2a',
        image_url: svgPlaceholder('Vadavalli · 8 Cent Corner', '#A6B79A', '#3E6350'),
        thumb_url: svgPlaceholder('Vadavalli · 8 Cent Corner', '#A6B79A', '#3E6350'),
        display_order: 0,
      },
    ],
  },
  {
    id: 'mock-prop-3',
    title: '1 Acre Agricultural Land',
    slug: '1-acre-agricultural-pollachi-road',
    description:
      'Fertile red-soil 1 acre farmland with 45 yielding coconut trees, drip irrigation setup, and free agricultural EB service. Ideal for farmhouse or weekend retreat.',
    location: 'Pollachi Road, Coimbatore',
    landmark: 'Near Kinathukadavu NH-83',
    district: 'Coimbatore',
    pincode: '642109',
    land_area: 1,
    area_unit: 'acre',
    price_per_unit: 4800000,
    total_price: 4800000,
    property_type: 'Agricultural',
    facing: 'east',
    road_access: true,
    road_width_ft: 24,
    is_corner_plot: false,
    plot_dimensions: '200 x 217 ft',
    approval_type: 'panchayat',
    water_status: 'available',
    electricity_status: 'available',
    nearby_facilities: ['NH-83 Highway', 'Town Market (10 min)'],
    price_negotiable: false,
    extra_costs_note: '',
    is_featured: false,
    documents_verified: true,
    documents_verified_on: '2026-11-10',
    patta_available: true,
    ec_checked: false,
    rera_number: null,
    video_url: '',
    status: 'sold',
    is_published: true,
    source_enquiry_id: null,
    created_at: '2026-11-15T09:00:00.000Z',
    updated_at: '2026-11-15T09:00:00.000Z',
    property_images: [
      {
        id: 'img-3a',
        image_url: svgPlaceholder('Pollachi Road · 1 Acre Farm', '#8FA58B', '#244A3A'),
        thumb_url: svgPlaceholder('Pollachi Road · 1 Acre Farm', '#8FA58B', '#244A3A'),
        display_order: 0,
      },
    ],
  },
];

// DUMMY: Sample enquiries & visits for mock mode
const SEED_ENQUIRIES = [
  {
    id: 'mock-enq-1',
    user_id: 'mock-cust-1',
    property_id: null,
    enquiry_type: 'general',
    purpose: 'sell',
    customer_name: 'Ravi',
    phone: '+919843011204',
    email: null,
    message: 'Looking to sell my 10 cent plot near Neelambur bypass.',
    budget: null,
    sell_location: 'Neelambur, Coimbatore',
    sell_area: '10 cent',
    sell_expected_price: '₹ 7,50,000 / cent',
    status: 'New',
    visit_date: '2026-12-06',
    visit_time: '10:00 AM',
    created_at: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'mock-enq-2',
    user_id: 'mock-cust-2',
    property_id: 'mock-prop-2',
    enquiry_type: 'location_request',
    purpose: 'buy',
    customer_name: 'Mani',
    phone: '+919789455312',
    email: null,
    message: 'Requested exact location for 8 Cent Corner Plot.',
    budget: null,
    sell_location: null,
    sell_area: null,
    sell_expected_price: null,
    status: 'Visit scheduled',
    visit_date: '2026-12-07',
    visit_time: '4:00 PM',
    created_at: '2026-11-28T10:00:00.000Z',
  },
];

// DUMMY: Sample property views & customer profiles for mock Land Views report
const SEED_PROPERTY_VIEWS = [
  {
    id: 'mock-view-1',
    user_id: 'mock-cust-2',
    property_id: 'mock-prop-2',
    viewed_at: '2026-12-05T09:15:00.000Z',
    source: 'list',
  },
  {
    id: 'mock-view-2',
    user_id: 'mock-cust-3',
    property_id: 'mock-prop-1',
    viewed_at: '2026-12-04T11:00:00.000Z',
    source: 'list',
  },
  {
    id: 'mock-view-3',
    user_id: 'mock-cust-3',
    property_id: 'mock-prop-1',
    viewed_at: '2026-12-05T14:20:00.000Z',
    source: 'saved',
  },
  {
    id: 'mock-view-4',
    user_id: 'mock-cust-3',
    property_id: 'mock-prop-2',
    viewed_at: '2026-12-06T16:10:00.000Z',
    source: 'whatsapp_link',
  },
];

const SEED_PROFILES = {
  'mock-cust-1': {
    id: 'mock-cust-1',
    name: 'Ravi',
    phone: '+919843011204',
    email: 'ravi@example.com',
    purpose: 'sell',
    created_at: '2026-11-25T09:00:00.000Z',
  },
  'mock-cust-2': {
    id: 'mock-cust-2',
    name: 'Mani',
    phone: '+919789455312',
    email: null,
    purpose: 'buy',
    created_at: '2026-11-26T11:30:00.000Z',
  },
  'mock-cust-3': {
    id: 'mock-cust-3',
    name: 'Karthik',
    phone: '+919842211223',
    email: null,
    purpose: 'buy',
    created_at: '2026-12-01T14:00:00.000Z',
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

export const mockStore = {
  getProperties() {
    const data = read(KEYS.properties, null);
    if (!data) {
      write(KEYS.properties, SEED_PROPERTIES);
      return SEED_PROPERTIES;
    }
    return data;
  },
  setProperties(list) {
    write(KEYS.properties, list);
  },
  getEnquiries() {
    const data = read(KEYS.enquiries, null);
    if (!data) {
      write(KEYS.enquiries, SEED_ENQUIRIES);
      return SEED_ENQUIRIES;
    }
    return data;
  },
  setEnquiries(list) {
    write(KEYS.enquiries, list);
  },
  getSavedMap() {
    return read(KEYS.saved, {});
  },
  setSavedMap(map) {
    write(KEYS.saved, map);
  },
  getSettings() {
    const data = read(KEYS.settings, null);
    if (!data) {
      write(KEYS.settings, DEFAULT_BUSINESS);
      return DEFAULT_BUSINESS;
    }
    return data;
  },
  setSettings(settings) {
    write(KEYS.settings, settings);
  },
  getSession() {
    return read(KEYS.session, null);
  },
  setSession(session) {
    if (session) write(KEYS.session, session);
    else localStorage.removeItem(KEYS.session);
  },
  getProfiles() {
    const data = read(KEYS.profiles, null);
    if (!data) {
      write(KEYS.profiles, SEED_PROFILES);
      return SEED_PROFILES;
    }
    return data;
  },
  setProfiles(map) {
    write(KEYS.profiles, map);
  },
  getPropertyViews() {
    const data = read(KEYS.propertyViews, null);
    if (!data) {
      write(KEYS.propertyViews, SEED_PROPERTY_VIEWS);
      return SEED_PROPERTY_VIEWS;
    }
    return data;
  },
  setPropertyViews(list) {
    write(KEYS.propertyViews, list);
  },
};
