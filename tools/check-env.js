import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientEnvPath = path.resolve(__dirname, '../client/.env');
const toolsEnvPath = path.resolve(__dirname, './.env');

function parseEnvFile(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    result[key] = val;
  }
  return result;
}

const DUMMY_PATTERNS = [
  'YOUR_PROJECT_REF',
  '[YOUR-DATABASE-PASSWORD]',
  'your-supabase-anon',
  'your-service-role-key',
  'your-site.pages.dev',
  'owner@yourdomain.example',
  'replace-with-strong-password',
  '1x00000000000000000000AA',
  'placeholder',
  'dummy',
];

function isDummy(val) {
  if (!val || !String(val).trim()) return true;
  return DUMMY_PATTERNS.some((p) => String(val).includes(p));
}

function checkFile(label, filePath, requiredKeys, optionalKeys = []) {
  console.log(`\n=== ${label} (${filePath}) ===`);
  if (!fs.existsSync(filePath)) {
    console.log('MISSING FILE');
    return requiredKeys.length;
  }
  const parsed = parseEnvFile(fs.readFileSync(filePath, 'utf8'));
  let dummyCount = 0;

  for (const key of requiredKeys) {
    const val = parsed[key];
    if (isDummy(val)) {
      console.log(`  [DUMMY/MISSING] ${key}`);
      dummyCount += 1;
    } else {
      console.log(`  [OK]            ${key}`);
    }
  }
  for (const key of optionalKeys) {
    const val = parsed[key];
    console.log(`  [OPTIONAL]      ${key} = ${val ? val : '(empty)'}`);
  }
  return dummyCount;
}

const clientIssues = checkFile(
  'Client Env',
  clientEnvPath,
  [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_ANON_KEY',
    'VITE_TURNSTILE_SITE_KEY',
    'VITE_SITE_URL',
  ],
  ['VITE_APP_MODE', 'VITE_MEDIA_BASE_URL']
);

const toolsIssues = checkFile('Tools Env', toolsEnvPath, [
  'DATABASE_URL',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD',
]);

console.log(`\nSummary: ${clientIssues} client dummy/missing, ${toolsIssues} tools dummy/missing.`);
