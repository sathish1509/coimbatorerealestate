import { TURNSTILE_TEST_SITE_KEY } from '@/shared/config/business';

export const APP_MODE = (import.meta.env.VITE_APP_MODE || 'mock').toLowerCase();
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || ''; // DUMMY: Set real VITE_SUPABASE_URL in client/.env
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''; // DUMMY: Set real VITE_SUPABASE_ANON_KEY in client/.env
export const TURNSTILE_SITE_KEY =
  import.meta.env.VITE_TURNSTILE_SITE_KEY || TURNSTILE_TEST_SITE_KEY; // DUMMY: Set real VITE_TURNSTILE_SITE_KEY in client/.env
export const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/+$/, ''); // DUMMY: Set real VITE_SITE_URL in client/.env
export const PUBLIC_SITE_URL = (import.meta.env.VITE_PUBLIC_SITE_URL || SITE_URL || '').replace(/\/+$/, '');
export const ADMIN_URL = (import.meta.env.VITE_ADMIN_URL || '').replace(/\/+$/, '');
export const MEDIA_BASE_URL = (import.meta.env.VITE_MEDIA_BASE_URL || '').replace(/\/+$/, '');

export const IS_PROD = import.meta.env.PROD;

function isDummyUrl(val) {
  return (
    !val ||
    val.includes('YOUR_PROJECT_REF') ||
    val.includes('placeholder') ||
    val.includes('dummy') ||
    !val.startsWith('https://')
  );
}

function isDummyKey(val) {
  return (
    !val ||
    val.includes('your-supabase-anon') ||
    val.includes('placeholder') ||
    val.includes('dummy')
  );
}

const hasDummyUrl = isDummyUrl(SUPABASE_URL);
const hasDummyKey = isDummyKey(SUPABASE_ANON_KEY);

// Production builds must never fall back to mock mode.
export const IS_MOCK_MODE = import.meta.env.DEV && APP_MODE === 'mock';
export const IS_SUPABASE_CONFIGURED = !hasDummyUrl && !hasDummyKey;

export function getEnvIssues() {
  if (IS_MOCK_MODE) return [];
  const issues = [];
  if (hasDummyUrl) {
    issues.push({
      name: 'VITE_SUPABASE_URL',
      reason: 'Missing or still set to placeholder (must be https://<project-ref>.supabase.co)',
    });
  }
  if (hasDummyKey) {
    issues.push({
      name: 'VITE_SUPABASE_ANON_KEY',
      reason: 'Missing or still set to placeholder anon key',
    });
  }
  if (IS_PROD && (!SITE_URL || SITE_URL.includes('your-site') || SITE_URL.includes('localhost'))) {
    issues.push({
      name: 'VITE_SITE_URL',
      reason: 'Missing or still set to localhost/placeholder for production',
    });
  }
  const appTarget = typeof __APP_TARGET__ !== 'undefined' ? __APP_TARGET__ : 'public';
  if (IS_PROD && appTarget === 'admin') {
    if (!ADMIN_URL || ADMIN_URL.includes('your-site') || ADMIN_URL.includes('localhost')) {
      issues.push({
        name: 'VITE_ADMIN_URL',
        reason: 'Missing or still set to localhost/placeholder for admin production build',
      });
    }
    if (!PUBLIC_SITE_URL || PUBLIC_SITE_URL.includes('your-site') || PUBLIC_SITE_URL.includes('localhost')) {
      issues.push({
        name: 'VITE_PUBLIC_SITE_URL',
        reason: 'Missing or still set to localhost/placeholder for admin production build',
      });
    }
  }
  if (IS_PROD && TURNSTILE_SITE_KEY === TURNSTILE_TEST_SITE_KEY) {
    issues.push({
      name: 'VITE_TURNSTILE_SITE_KEY',
      reason: 'Still using Cloudflare test key in production build',
    });
  }
  return issues;
}

export const ENV_ISSUES = getEnvIssues();
