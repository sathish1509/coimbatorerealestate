import dotenv from 'dotenv';
import { fetchTestCustomerToken } from './get-test-token.js';

dotenv.config();

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const ANON_KEY = process.env.SUPABASE_ANON_KEY || '';

function isDummy(val) {
  return (
    !val ||
    val.includes('YOUR_PROJECT_REF') ||
    val.includes('your-supabase-anon') ||
    val.includes('placeholder') ||
    val.includes('dummy')
  );
}

function decodeJwtPayload(token) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function isTokenExpired(token) {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return true;
  return payload.exp * 1000 <= Date.now() + 30_000;
}

async function check(name, fn) {
  try {
    const result = await fn();
    if (result.ok) {
      console.log(`PASS: ${name} — ${result.detail}`);
      return true;
    }
    console.log(`FAIL: ${name} — ${result.detail}`);
    return false;
  } catch (err) {
    console.log(`FAIL: ${name} — ${err.message}`);
    return false;
  }
}

async function restGet(path, token) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

async function main() {
  if (isDummy(SUPABASE_URL) || isDummy(ANON_KEY)) {
    console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY in tools/.env.');
    process.exit(1);
  }

  let customerToken = process.env.CUSTOMER_ACCESS_TOKEN || '';
  if (!customerToken || isTokenExpired(customerToken)) {
    customerToken = await fetchTestCustomerToken({ saveToEnv: true });
  }
  const custASub = decodeJwtPayload(customerToken)?.sub;

  let allPass = true;

  for (const table of [
    'property_private_location',
    'property_private_details',
    'price_history',
    'enquiry_admin_data',
    'property_views',
    'customer_admin_data',
  ]) {
    allPass &&= await check(`Anon read ${table}`, async () => {
      const r = await restGet(`${table}?select=*`, ANON_KEY);
      const emptyOrDenied =
        r.status === 401 || r.status === 403 || (Array.isArray(r.json) && r.json.length === 0);
      return { ok: emptyOrDenied, detail: `HTTP ${r.status}` };
    });

    allPass &&= await check(`Customer read ${table}`, async () => {
      const r = await restGet(`${table}?select=*`, customerToken);
      const emptyOrDenied =
        r.status === 401 || r.status === 403 || (Array.isArray(r.json) && r.json.length === 0);
      return { ok: emptyOrDenied, detail: `HTTP ${r.status}` };
    });
  }

  for (const gated of ['property_cards', 'properties', 'property_images']) {
    allPass &&= await check(`Anon cannot read ${gated}`, async () => {
      const r = await restGet(`${gated}?select=*`, ANON_KEY);
      const blockedOrEmpty =
        r.status === 401 || r.status === 403 || (Array.isArray(r.json) && r.json.length === 0);
      return { ok: blockedOrEmpty, detail: `HTTP ${r.status}` };
    });
  }

  allPass &&= await check('Anon can still read business_settings', async () => {
    const r = await restGet('business_settings?select=id,business_name,phone,whatsapp&id=eq.1', ANON_KEY);
    return { ok: r.status === 200, detail: `HTTP ${r.status}` };
  });

  // Two-customer enquiry isolation check
  if (process.env.TEST_CUSTOMER2_PHONE && process.env.TEST_CUSTOMER2_OTP) {
    const custBToken = await fetchTestCustomerToken({
      phone: process.env.TEST_CUSTOMER2_PHONE,
      otp: process.env.TEST_CUSTOMER2_OTP,
      saveToEnv: false,
    });
    const custBSub = decodeJwtPayload(custBToken)?.sub;

    await fetch(`${SUPABASE_URL}/rest/v1/enquiries`, {
      method: 'POST',
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${custBToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: custBSub,
        enquiry_type: 'general',
        purpose: 'buy',
        customer_name: 'Test Customer B',
        phone: process.env.TEST_CUSTOMER2_PHONE,
        status: 'New',
      }),
    });

    allPass &&= await check('Customer A cannot read Customer B enquiries (base table & view)', async () => {
      const [baseRes, viewRes] = await Promise.all([
        restGet('enquiries?select=id,user_id', customerToken),
        restGet('customer_enquiries?select=id,user_id', customerToken),
      ]);
      const baseForeign = Array.isArray(baseRes.json)
        ? baseRes.json.filter((r) => r.user_id !== custASub)
        : [];
      const viewForeign = Array.isArray(viewRes.json)
        ? viewRes.json.filter((r) => r.user_id !== custASub)
        : [];
      return {
        ok: baseForeign.length === 0 && viewForeign.length === 0,
        detail: `foreign_base=${baseForeign.length}, foreign_view=${viewForeign.length}`,
      };
    });
  } else {
    allPass &&= await check('Customer reads only own enquiries', async () => {
      const r = await restGet('enquiries?select=id,user_id', customerToken);
      if (!Array.isArray(r.json)) {
        return { ok: r.status === 401 || r.status === 403, detail: `HTTP ${r.status}` };
      }
      const foreign = r.json.filter((row) => row.user_id !== custASub);
      return { ok: foreign.length === 0, detail: `${r.json.length} own rows, ${foreign.length} foreign` };
    });
  }

  allPass &&= await check('Customer cannot update properties', async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/properties?is_published=eq.true`, {
      method: 'PATCH',
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${customerToken}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({ price_per_unit: 1 }),
    });
    const body = await res.json().catch(() => []);
    const blocked = res.status === 401 || res.status === 403 || (Array.isArray(body) && body.length === 0);
    return { ok: blocked, detail: `HTTP ${res.status}, updated=${Array.isArray(body) ? body.length : 'n/a'}` };
  });

  allPass &&= await check('Customer cannot upload to property-photos storage', async () => {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/property-photos/unauth-test.jpg`, {
      method: 'POST',
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${customerToken}`,
        'Content-Type': 'image/jpeg',
      },
      body: new Uint8Array([1, 2, 3]),
    });
    const blocked = res.status === 400 || res.status === 401 || res.status === 403;
    return { ok: blocked, detail: `HTTP ${res.status}` };
  });

  for (const bucket of ['property-photos', 'brand']) {
    allPass &&= await check(`Anon cannot list objects in ${bucket} bucket`, async () => {
      const res = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${bucket}`, {
        method: 'POST',
        headers: {
          apikey: ANON_KEY,
          Authorization: `Bearer ${ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prefix: '', limit: 100, offset: 0 }),
      });
      const body = await res.json().catch(() => null);
      const blockedOrEmpty =
        res.status === 401 ||
        res.status === 403 ||
        (Array.isArray(body) && body.length === 0);
      return {
        ok: blockedOrEmpty,
        detail: `HTTP ${res.status}, items=${Array.isArray(body) ? body.length : 'n/a'}`,
      };
    });
  }

  // Optional AAL1-admin check (when ADMIN_AAL1_ACCESS_TOKEN is supplied for an MFA-enrolled admin)
  const adminAal1Token = process.env.ADMIN_AAL1_ACCESS_TOKEN || '';
  if (adminAal1Token) {
    for (const table of [
      'property_private_location',
      'property_private_details',
      'price_history',
      'enquiry_admin_data',
      'property_views',
      'customer_admin_data',
    ]) {
      allPass &&= await check(`AAL1 admin cannot read ${table}`, async () => {
        const r = await restGet(`${table}?select=*`, adminAal1Token);
        const emptyOrDenied =
          r.status === 401 || r.status === 403 || (Array.isArray(r.json) && r.json.length === 0);
        return { ok: emptyOrDenied, detail: `HTTP ${r.status}` };
      });
    }

    for (const fn of ['admin_list_customers', 'admin_get_land_views_report']) {
      allPass &&= await check(`AAL1 admin cannot call rpc/${fn}`, async () => {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
          method: 'POST',
          headers: {
            apikey: ANON_KEY,
            Authorization: `Bearer ${adminAal1Token}`,
            'Content-Type': 'application/json',
          },
          body: '{}',
        });
        const blocked = res.status === 401 || res.status === 403 || res.status === 400;
        return { ok: blocked, detail: `HTTP ${res.status}` };
      });
    }
  } else {
    console.log(
      'SKIP: AAL1 admin MFA check (set ADMIN_AAL1_ACCESS_TOKEN in tools/.env for an MFA-enrolled admin to verify live).'
    );
  }

  process.exit(allPass ? 0 : 1);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
