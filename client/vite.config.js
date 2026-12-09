import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_TURNSTILE_KEY = '1x00000000000000000000AA';

function isDummySupabaseUrl(val) {
  return (
    !val ||
    val.includes('YOUR_PROJECT_REF') ||
    val.includes('placeholder') ||
    val.includes('dummy') ||
    !val.startsWith('https://')
  );
}

function isDummyAnonKey(val) {
  return (
    !val ||
    val.includes('your-supabase-anon') ||
    val.includes('placeholder') ||
    val.includes('dummy')
  );
}

function isDummyTurnstile(val) {
  return !val || val === TEST_TURNSTILE_KEY || val.includes('placeholder') || val.includes('dummy');
}

function isDummySiteUrl(val) {
  return (
    !val ||
    val.includes('your-site') ||
    val.includes('localhost') ||
    val.includes('placeholder') ||
    val.includes('dummy') ||
    !val.startsWith('https://')
  );
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, __dirname, 'VITE_');
  const appMode = (process.env.VITE_APP_MODE ?? env.VITE_APP_MODE ?? '').toLowerCase();
  const supaUrl = process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '';
  const supaKey = process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? '';
  const turnstileKey = process.env.VITE_TURNSTILE_SITE_KEY ?? env.VITE_TURNSTILE_SITE_KEY ?? '';
  const siteUrl = process.env.VITE_SITE_URL ?? env.VITE_SITE_URL ?? '';

  if (command === 'build') {
    const errors = [];
    if (appMode !== 'live') errors.push('VITE_APP_MODE must be "live"');
    if (isDummySupabaseUrl(supaUrl)) errors.push('VITE_SUPABASE_URL is missing or dummy');
    if (isDummyAnonKey(supaKey)) errors.push('VITE_SUPABASE_ANON_KEY is missing or dummy');
    if (isDummyTurnstile(turnstileKey)) errors.push('VITE_TURNSTILE_SITE_KEY is missing or using test key');
    if (isDummySiteUrl(siteUrl)) errors.push('VITE_SITE_URL is missing, localhost, or dummy');

    if (errors.length > 0) {
      throw new Error(`[vite build] Production build blocked:\n  - ${errors.join('\n  - ')}`);
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
  };
});
