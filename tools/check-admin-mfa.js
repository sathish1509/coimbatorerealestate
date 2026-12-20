import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';

function isDummy(val) {
  return (
    !val ||
    val.includes('YOUR_PROJECT_REF') ||
    val.includes('your-service-role-key') ||
    val.includes('yourdomain.example') ||
    val.includes('placeholder') ||
    val.includes('dummy') ||
    val === 'admin@example.com'
  );
}

async function main() {
  if (isDummy(SUPABASE_URL) || isDummy(SERVICE_ROLE_KEY) || isDummy(ADMIN_EMAIL)) {
    console.error(
      'FAIL: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and ADMIN_EMAIL in tools/.env must all be real values.'
    );
    process.exit(1);
  }

  const headers = {
    apikey: SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  };

  const listRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=1&per_page=100`, {
    headers,
  });
  if (!listRes.ok) {
    console.error(`FAIL: Could not list auth users (HTTP ${listRes.status}).`);
    process.exit(1);
  }
  const { users = [] } = await listRes.json();
  const adminUser = users.find((u) => u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase());
  if (!adminUser) {
    console.error(`FAIL: Admin user ${ADMIN_EMAIL} not found.`);
    process.exit(1);
  }

  const factorsRes = await fetch(
    `${SUPABASE_URL}/auth/v1/admin/users/${adminUser.id}/factors`,
    { headers }
  );
  if (!factorsRes.ok) {
    console.error(`FAIL: Could not list MFA factors (HTTP ${factorsRes.status}).`);
    process.exit(1);
  }
  const factors = await factorsRes.json();
  const verifiedTotp = Array.isArray(factors)
    ? factors.filter((f) => f.factor_type === 'totp' && f.status === 'verified')
    : [];

  if (verifiedTotp.length === 0) {
    console.error(`FAIL: Admin ${ADMIN_EMAIL} has no verified TOTP MFA factor enrolled.`);
    process.exit(1);
  }

  console.log(`PASS: Admin ${ADMIN_EMAIL} has ${verifiedTotp.length} verified TOTP factor(s).`);
}

main().catch((err) => {
  console.error('FAIL: check-admin-mfa error:', err.message || err);
  process.exit(1);
});
