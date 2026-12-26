import fs from 'node:fs';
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

function toOrigin(url) {
  if (!url) return '';
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

function cloudflareStaticPlugin(target, outDir, envVars) {
  return {
    name: `cf-pages-static-${target}`,
    closeBundle() {
      const supaOrigin = toOrigin(envVars.supaUrl) || 'https://*.supabase.co';
      const mediaOrigin = toOrigin(envVars.mediaUrl);
      const siteUrl = (envVars.siteUrl || '').replace(/\/+$/, '');

      const headersFile = path.join(outDir, '_headers');
      if (fs.existsSync(headersFile)) {
        let content = fs.readFileSync(headersFile, 'utf8');
        content = content
          .replace(/__SUPABASE_ORIGIN__/g, supaOrigin)
          .replace(/\s*__MEDIA_ORIGIN__/g, mediaOrigin ? ` ${mediaOrigin}` : '');
        fs.writeFileSync(headersFile, content, 'utf8');
      }

      if (target === 'public') {
        const robotsFile = path.join(outDir, 'robots.txt');
        if (fs.existsSync(robotsFile)) {
          const robots = fs.readFileSync(robotsFile, 'utf8').replace(/__SITE_URL__/g, siteUrl);
          fs.writeFileSync(robotsFile, robots, 'utf8');
        }
        const sitemapFile = path.join(outDir, 'sitemap.xml');
        if (fs.existsSync(sitemapFile)) {
          const sitemap = fs.readFileSync(sitemapFile, 'utf8').replace(/__SITE_URL__/g, siteUrl);
          fs.writeFileSync(sitemapFile, sitemap, 'utf8');
        }
      }
    },
  };
}

export function createAppViteConfig(target, defaultPort) {
  return defineConfig(({ command, mode }) => {
    const env = loadEnv(mode, __dirname, 'VITE_');
    const appMode = (process.env.VITE_APP_MODE ?? env.VITE_APP_MODE ?? '').toLowerCase();
    const supaUrl = process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '';
    const supaKey = process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? '';
    const turnstileKey = process.env.VITE_TURNSTILE_SITE_KEY ?? env.VITE_TURNSTILE_SITE_KEY ?? '';
    const siteUrl = process.env.VITE_SITE_URL ?? env.VITE_SITE_URL ?? '';
    const adminUrl = process.env.VITE_ADMIN_URL ?? env.VITE_ADMIN_URL ?? '';
    const publicSiteUrl = process.env.VITE_PUBLIC_SITE_URL ?? env.VITE_PUBLIC_SITE_URL ?? '';

    if (command === 'build') {
      const errors = [];
      if (appMode !== 'live') errors.push('VITE_APP_MODE must be "live"');
      if (isDummySupabaseUrl(supaUrl)) errors.push('VITE_SUPABASE_URL is missing or dummy');
      if (isDummyAnonKey(supaKey)) errors.push('VITE_SUPABASE_ANON_KEY is missing or dummy');
      if (isDummyTurnstile(turnstileKey)) errors.push('VITE_TURNSTILE_SITE_KEY is missing or using test key');
      if (isDummySiteUrl(siteUrl)) errors.push('VITE_SITE_URL is missing, localhost, or dummy');
      if (target === 'admin') {
        if (isDummySiteUrl(adminUrl)) errors.push('VITE_ADMIN_URL is missing, localhost, or dummy');
        if (isDummySiteUrl(publicSiteUrl)) errors.push('VITE_PUBLIC_SITE_URL is missing, localhost, or dummy');
      }

      if (errors.length > 0) {
        throw new Error(`[vite build:${target}] Production build blocked:\n  - ${errors.join('\n  - ')}`);
      }
    }

    const appRoot = path.resolve(__dirname, 'src/apps', target);
    const outDir = path.resolve(__dirname, '..', `dist-${target}`);
    const mediaUrl = process.env.VITE_MEDIA_BASE_URL ?? env.VITE_MEDIA_BASE_URL ?? '';

    return {
      root: appRoot,
      envDir: __dirname,
      publicDir: path.resolve(appRoot, 'public'),
      plugins: [
        react(),
        tailwindcss(),
        cloudflareStaticPlugin(target, outDir, { supaUrl, mediaUrl, siteUrl }),
      ],
      define: {
        __APP_TARGET__: JSON.stringify(target),
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, 'src'),
        },
      },
      server: {
        port: defaultPort,
        strictPort: true,
      },
      preview: {
        port: defaultPort + 100,
        strictPort: true,
      },
      build: {
        outDir,
        emptyOutDir: true,
      },
    };
  });
}
