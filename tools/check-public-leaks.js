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

  // 1. Public Supabase REST API response for published property cards
  const apiUrl = `${supaUrl}/rest/v1/property_cards?select=*`;
  const apiBody = await fetchText(apiUrl, {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
  });
  const apiLeaks = findLeaks(apiBody);
  if (apiLeaks.length > 0) {
    console.error(`FAIL: Public property_cards API response leaked: ${apiLeaks.join(', ')}`);
    failed = true;
  } else {
    console.log('PASS: Public property_cards REST API response contains no private fields.');
  }

  // Confirm anon cannot read base properties or property_images
  const basePropRes = await fetch(`${supaUrl}/rest/v1/properties?select=*`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  });
  if (basePropRes.ok) {
    const baseData = await basePropRes.json().catch(() => []);
    if (Array.isArray(baseData) && baseData.length > 0) {
      console.error('FAIL: Anon was able to read rows from base properties table.');
      failed = true;
    }
  }

  let firstSlug = null;
  try {
    const parsed = JSON.parse(apiBody);
    firstSlug = parsed[0]?.slug || null;
  } catch {
    firstSlug = null;
  }

  // 2. Public HTML pages
  const pages = ['/', '/lands'];
  if (firstSlug) pages.push(`/lands/${firstSlug}`);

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

