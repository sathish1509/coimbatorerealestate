import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientEnvPath = path.resolve(__dirname, '../client/.env');

function parseEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
  }
  return out;
}

const FORBIDDEN_KEYS = [
  'owner_name',
  'owner_phone',
  'survey_number',
  'min_acceptable_price',
  'commission_terms',
  'internal_notes',
  'latitude',
  'longitude',
  'map_link',
  'map_embed_url',
  'price_history',
  'customer_admin_data',
];

function findLeaks(text) {
  const low = String(text || '').toLowerCase();
  return FORBIDDEN_KEYS.filter((k) => low.includes(k));
}

async function fetchText(url, headers = {}) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.text();
}

async function main() {
  const cEnv = parseEnv(clientEnvPath);
  const siteUrl = (process.env.SITE_URL || cEnv.VITE_SITE_URL || '').replace(/\/+$/, '');
  const supaUrl = (process.env.SUPABASE_URL || cEnv.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = process.env.SUPABASE_ANON_KEY || cEnv.VITE_SUPABASE_ANON_KEY || '';

  if (!siteUrl || !supaUrl || supaUrl.includes('YOUR_PROJECT_REF') || !anonKey || anonKey.includes('your-supabase-anon')) {
    console.error('Missing running SITE_URL or live SUPABASE_URL / SUPABASE_ANON_KEY.');
    process.exit(1);
  }

  let failed = false;

  // 1. Anon MUST receive zero land data from property_cards, properties, and property_images
  for (const gated of ['property_cards', 'properties', 'property_images']) {
    const res = await fetch(`${supaUrl}/rest/v1/${gated}?select=*`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    });
    if (res.ok) {
      const data = await res.json().catch(() => []);
      if (Array.isArray(data) && data.length > 0) {
        console.error(`FAIL: Anon was able to read ${data.length} rows from ${gated}.`);
        failed = true;
      } else {
        console.log(`PASS: Anon received 0 rows from ${gated} (HTTP ${res.status}).`);
      }
    } else if (res.status === 401 || res.status === 403) {
      console.log(`PASS: Anon denied access to ${gated} (HTTP ${res.status}).`);
    } else {
      console.error(`FAIL: Unexpected HTTP ${res.status} checking anon access to ${gated}.`);
      failed = true;
    }
  }

  // 2. Anon CAN still read public business_settings (contact details for Welcome Gate)
  const settingsRes = await fetch(`${supaUrl}/rest/v1/business_settings?select=*&id=eq.1`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  });
  if (!settingsRes.ok) {
    console.error(`FAIL: Anon could not read business_settings (HTTP ${settingsRes.status}).`);
    failed = true;
  } else {
    console.log('PASS: Anon can read business_settings.');
  }

  // 3. Public HTML pages
  const pages = ['/', '/login', '/signup', '/forgot-password', '/contact', '/privacy'];

  for (const p of pages) {
    const html = await fetchText(`${siteUrl}${p}`);
    const leaks = findLeaks(html);
    if (leaks.length > 0) {
      console.error(`FAIL: Page ${p} HTML leaked: ${leaks.join(', ')}`);
      failed = true;
    } else {
      console.log(`PASS: Page ${p} HTML contains no private fields.`);
    }
  }

  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

