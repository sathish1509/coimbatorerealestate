// Standardised internal route paths for the Admin app (kept outside shared/ to preserve public/admin split).
export const ADMIN_PATHS = {
  ROOT: '/',
  LOGIN: '/login',
  MFA_VERIFY: '/mfa-verify',
  DASHBOARD: '/dashboard',
  PROPERTIES: '/properties',
  PROPERTY_NEW: '/properties/new',
  PROPERTY_NEW_FROM_ENQUIRY: (enquiryId) =>
    `/properties/new?fromEnquiry=${encodeURIComponent(String(enquiryId || ''))}`,
  PROPERTY_VIEW: (id) => `/properties/${encodeURIComponent(String(id || ''))}`,
  PROPERTY_EDIT: (id) => `/properties/${encodeURIComponent(String(id || ''))}/edit`,
  ENQUIRIES: '/enquiries',
  CUSTOMERS: '/customers',
  CUSTOMERS_FOLLOW_UP_DUE: '/customers?filter=follow_up_due',
  VISITS: '/visits',
  VIEWS: '/views',
  SETTINGS: '/settings',
};
