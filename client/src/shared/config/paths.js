// Standardised internal route paths for the Public app.
export const PUBLIC_PATHS = {
  HOME: '/',
  LANDS: '/lands',
  LAND_DETAIL: (slug) => `/lands/${encodeURIComponent(String(slug || ''))}`,
  SELL: '/sell',
  ABOUT: '/about',
  CONTACT: '/contact',
  PRIVACY: '/privacy',
  LOGIN: '/login',
  LOGIN_WITH_NEXT: (next) => `/login?next=${encodeURIComponent(String(next || '/lands'))}`,
  SIGNUP: '/signup',
  SIGNUP_WITH_NEXT: (next) => `/signup?next=${encodeURIComponent(String(next || '/lands'))}`,
  FORGOT_PASSWORD: '/forgot-password',
  ACCOUNT: '/account',
  ACCOUNT_SAVED: '/account/saved',
  ACCOUNT_PROFILE: '/account/profile',
};
