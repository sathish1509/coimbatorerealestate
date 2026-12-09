export const PROPERTY_TYPES = ['Residential', 'Agricultural', 'Commercial'];

export const AREA_UNITS = [
  { value: 'cent', label: 'Cent' },
  { value: 'acre', label: 'Acre' },
];

export const PROPERTY_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'available', label: 'Available' },
  { value: 'under_negotiation', label: 'Under negotiation' },
  { value: 'sold', label: 'Sold' },
];

export const PUBLIC_PROPERTY_STATUSES = [
  { value: 'available', label: 'Available' },
  { value: 'under_negotiation', label: 'Under negotiation' },
  { value: 'sold', label: 'Sold' },
];

export const PROPERTY_STATUS_LABELS = {
  draft: 'Draft',
  available: 'Available',
  under_negotiation: 'Under negotiation',
  sold: 'Sold',
  Available: 'Available',
  Sold: 'Sold',
};

export const FACING_OPTIONS = [
  { value: 'east', label: 'East' },
  { value: 'west', label: 'West' },
  { value: 'north', label: 'North' },
  { value: 'south', label: 'South' },
  { value: 'north_east', label: 'North-East' },
  { value: 'north_west', label: 'North-West' },
  { value: 'south_east', label: 'South-East' },
  { value: 'south_west', label: 'South-West' },
  { value: 'unknown', label: 'Unknown' },
];

export const APPROVAL_TYPES = [
  { value: 'dtcp', label: 'DTCP Approved' },
  { value: 'cmda', label: 'CMDA Approved' },
  { value: 'panchayat', label: 'Panchayat Approved' },
  { value: 'unapproved', label: 'Unapproved' },
  { value: 'not_sure', label: 'Not sure' },
];

export const UTILITY_STATUSES = [
  { value: 'not_checked', label: 'Not checked' },
  { value: 'available', label: 'Available' },
  { value: 'not_available', label: 'Not available' },
];

export const PRICE_RANGE_OPTIONS = [
  { value: 'all', label: 'Any budget' },
  { value: 'under_25l', label: 'Under ₹25L' },
  { value: '25l_50l', label: '₹25L – ₹50L' },
  { value: '50l_1cr', label: '₹50L – ₹1 Cr' },
  { value: 'above_1cr', label: 'Above ₹1 Cr' },
];

export const BUYER_ENQUIRY_STATUSES = [
  'New',
  'Contacted',
  'Location shared',
  'Interested',
  'Closed',
];

export const ENQUIRY_TYPES = {
  GENERAL: 'general',
  LOCATION_REQUEST: 'location_request',
};

export const SELLER_ENQUIRY_STATUSES = [
  'New',
  'Contacted',
  'Visit scheduled',
  'Visited',
  'Documents verified',
  'Listed',
  'Rejected',
];

export const SELLER_PIPELINE_STAGES = [
  'New',
  'Contacted',
  'Visit scheduled',
  'Visited',
  'Documents verified',
  'Listed',
];

export const ENQUIRY_PURPOSES = {
  BUY: 'buy',
  SELL: 'sell',
};

export const CUSTOMER_TAGS = [
  { value: 'none', label: 'None' },
  { value: 'hot', label: 'Hot' },
  { value: 'warm', label: 'Warm' },
  { value: 'cold', label: 'Cold' },
];

export const CUSTOMER_ENQUIRY_STATUS_LABELS = {
  New: 'Sent',
  Contacted: 'Contacted',
  'Location shared': 'Location shared',
  Interested: 'Contacted',
  'Visit scheduled': 'Visit scheduled',
  Visited: 'Visited',
  'Documents verified': 'Verified',
  Listed: 'Listed',
  Closed: 'Not going ahead',
  Rejected: 'Not going ahead',
};

export const CUSTOMER_ENQUIRY_STEPS = {
  buy: ['Sent', 'Contacted', 'Visit scheduled', 'Visited'],
  sell: ['Submitted', 'Visit planned', 'Visited', 'Verified', 'Listed'],
  location_request: ['Requested', 'Location shared'],
};

export const USER_ROLES = {
  ADMIN: 'admin',
  CUSTOMER: 'customer',
};

export const OTP_COOLDOWN_SECONDS = 60;
export const REQUIRE_LOGIN_TO_VIEW_LAND = true;
export const MAX_PHOTOS_PER_PROPERTY = 10;
export const MAX_RECENTLY_VIEWED = 10;
export const STALE_LISTING_DAYS = 30;
export const VERIFICATION_STALE_MONTHS = 6;
export const DRAFT_STALE_DAYS = 7;
export const STORAGE_BUCKET = 'property-photos';

// Mobile header Back button fallbacks per route pattern.
// null = hidden (root screens with nothing to go back to).
export const BACK_FALLBACKS = [
  { pattern: '/', fallback: null },
  { pattern: '/lands', fallback: '/' },
  { pattern: '/lands/:slug', fallback: '/lands' },
  { pattern: '/sell', fallback: '/' },
  { pattern: '/about', fallback: '/' },
  { pattern: '/contact', fallback: '/' },
  { pattern: '/privacy', fallback: '/' },
  { pattern: '/login', fallback: '/' },
  { pattern: '/signup', fallback: '/' },
  { pattern: '/account', fallback: '/' },
  { pattern: '/account/saved', fallback: '/account' },
  { pattern: '/account/profile', fallback: '/account' },
  { pattern: '/admin/login', fallback: '/' },
  { pattern: '/admin', fallback: null },
  { pattern: '/admin/dashboard', fallback: null },
  { pattern: '/admin/properties', fallback: '/admin' },
  { pattern: '/admin/properties/new', fallback: '/admin' },
  { pattern: '/admin/properties/:id/edit', fallback: '/admin' },
  { pattern: '/admin/enquiries', fallback: '/admin' },
  { pattern: '/admin/customers', fallback: '/admin' },
  { pattern: '/admin/visits', fallback: '/admin' },
  { pattern: '/admin/views', fallback: '/admin' },
  { pattern: '/admin/settings', fallback: '/admin' },
  { pattern: '*', fallback: '/' },
];

