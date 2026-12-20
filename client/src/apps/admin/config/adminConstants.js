export const ADMIN_BACK_FALLBACKS = [
  { pattern: '/login', fallback: null },
  { pattern: '/mfa-verify', fallback: '/login' },
  { pattern: '/', fallback: null },
  { pattern: '/dashboard', fallback: null },
  { pattern: '/properties', fallback: '/dashboard' },
  { pattern: '/properties/new', fallback: '/dashboard' },
  { pattern: '/properties/:id', fallback: '/properties' },
  { pattern: '/properties/:id/edit', fallback: '/properties' },
  { pattern: '/enquiries', fallback: '/dashboard' },
  { pattern: '/customers', fallback: '/dashboard' },
  { pattern: '/visits', fallback: '/dashboard' },
  { pattern: '/views', fallback: '/dashboard' },
  { pattern: '/settings', fallback: '/dashboard' },
  { pattern: '*', fallback: '/dashboard' },
];

