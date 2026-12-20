import dotenv from 'dotenv';

dotenv.config();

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
      'Refusing to run: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and ADMIN_EMAIL in tools/.env must all be real values.'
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
    console.error('Failed to list auth users:', await listRes.text());
    process.exit(1);
  }
  const { users = [] } = await listRes.json();
  const adminUser = users.find((u) => u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase());
  if (!adminUser) {
    console.error(`Admin user not found for ${ADMIN_EMAIL}`);
    process.exit(1);
  }

  const factorsRes = await fetch(
    `${SUPABASE_URL}/auth/v1/admin/users/${adminUser.id}/factors`,
    { headers }
  );
  if (!factorsRes.ok) {
    console.error('Failed to list MFA factors:', await factorsRes.text());
    process.exit(1);
  }
  const factors = await factorsRes.json();
  if (!Array.isArray(factors) || factors.length === 0) {
    console.log(`No MFA factors enrolled for ${ADMIN_EMAIL}. Nothing to unenroll.`);
    return;
  }

  for (const factor of factors) {
    const delRes = await fetch(
      `${SUPABASE_URL}/auth/v1/admin/users/${adminUser.id}/factors/${factor.id}`,
      { method: 'DELETE', headers }
    );
    if (!delRes.ok) {
      console.error(`Failed to delete MFA factor ${factor.id}:`, await delRes.text());
      process.exit(1);
    }
    console.log(`Break-glass: removed MFA factor ${factor.id} (${factor.factor_type || 'totp'}).`);
  }

  console.log(
    `Success: all MFA factors removed for ${ADMIN_EMAIL}. Sign in immediately and re-enrol TOTP MFA in Settings.`
  );
}

main().catch((err) => {
  console.error('break-glass-unenroll-mfa failed:', err);
  process.exit(1);
});

