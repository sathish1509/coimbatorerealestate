import dotenv from 'dotenv';

dotenv.config();

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

function isDummy(val) {
  return (
    !val ||
    val.includes('YOUR_PROJECT_REF') ||
    val.includes('your-service-role-key') ||
    val.includes('yourdomain.example') ||
    val.includes('replace-with-strong-password') ||
    val.includes('placeholder') ||
    val.includes('dummy') ||
    val === 'admin123' ||
    val === 'admin@example.com'
  );
}

async function main() {
  if (
    isDummy(SUPABASE_URL) ||
    isDummy(SERVICE_ROLE_KEY) ||
    isDummy(ADMIN_EMAIL) ||
    isDummy(ADMIN_PASSWORD)
  ) {
    console.error(
      'Refusing to run: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, and ADMIN_PASSWORD in tools/.env must all be real values.'
    );
    process.exit(1);
  }

  const headers = {
    apikey: SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  };

  let userId = null;
  const createRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true,
    }),
  });

  if (createRes.ok) {
    const created = await createRes.json();
    userId = created.id;
    console.log(`Created auth user ${ADMIN_EMAIL} (${userId})`);
  } else {
    const listRes = await fetch(
      `${SUPABASE_URL}/auth/v1/admin/users?page=1&per_page=100`,
      { headers }
    );
    if (!listRes.ok) {
      console.error('Failed to create or list auth users:', await createRes.text());
      process.exit(1);
    }
    const { users = [] } = await listRes.json();
    const existing = users.find((u) => u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase());
    if (!existing) {
      console.error('Failed to create user and could not find existing user:', await createRes.text());
      process.exit(1);
    }
    userId = existing.id;
    console.log(`Found existing auth user ${ADMIN_EMAIL} (${userId})`);
  }

  const profileRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ id: userId, role: 'admin' }),
  });

  if (!profileRes.ok) {
    console.error('Failed to promote profile to admin:', await profileRes.text());
    process.exit(1);
  }

  console.log(`Success: ${ADMIN_EMAIL} now has profiles.role = 'admin'.`);
}

main().catch((err) => {
  console.error('create-admin failed:', err);
  process.exit(1);
});

