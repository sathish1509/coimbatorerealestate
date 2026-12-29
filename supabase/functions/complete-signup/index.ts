// Edge Function: complete-signup (verify_jwt = false)
// No SMS/OTP required: accepts { phone, password, name, purpose, turnstile_token }.
// - Verifies Cloudflare Turnstile server-side.
// - Validates Indian 10-digit mobile number and password rules (min 8 chars, rejects common passwords).
// - Blocks existing users and never touches admin accounts.
// - Creates auth.users row via Admin API (phone_confirm: true so phone+password login works immediately).
// - Marks customer_profiles.phone_verified = false honestly (since no SMS OTP was sent).
// - Never logs phone numbers, passwords, or tokens.

import { getCorsHeaders } from '../_shared/cors.ts';
import { verifyTurnstileToken } from '../_shared/turnstile.ts';
import {
  getClientIp,
  normalizeIndianPhone,
  readJsonWithLimit,
  validatePassword,
} from '../_shared/crypto.ts';
import { createServiceClient, findAuthUserByIndianPhone, isAdminAccount } from '../_shared/adminClient.ts';

function jsonResponse(body: Record<string, unknown>, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, cors);
  }

  const parsed = await readJsonWithLimit(req);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, parsed.status, cors);
  }

  const phone = normalizeIndianPhone(parsed.body.phone);
  const password = String(parsed.body.password || '');
  const name = String(parsed.body.name || '').trim().slice(0, 100);
  const userPurpose = parsed.body.purpose === 'sell' ? 'sell' : 'buy';
  const turnstileToken = String(parsed.body.turnstile_token || '').trim();

  if (!name) {
    return jsonResponse({ error: 'Please enter your full name.' }, 400, cors);
  }
  if (!phone) {
    return jsonResponse({ error: 'Please enter a valid 10-digit Indian mobile number.' }, 400, cors);
  }

  const pwCheck = validatePassword(password);
  if (!pwCheck.ok) {
    return jsonResponse({ error: pwCheck.error }, 400, cors);
  }

  const clientIp = getClientIp(req);
  const captcha = await verifyTurnstileToken(turnstileToken, clientIp === 'unknown' ? null : clientIp);
  if (!captcha.success) {
    return jsonResponse({ error: 'Security verification failed. Please try again.' }, 400, cors);
  }

  const admin = createServiceClient();

  // Never touch an existing user or admin account
  const existing = await findAuthUserByIndianPhone(admin, phone.e164);
  if (existing) {
    const adminUser = await isAdminAccount(admin, existing.id);
    return jsonResponse(
      {
        error: adminUser
          ? 'This action is not permitted for this account.'
          : 'An account already exists for this phone number. Please log in instead.',
      },
      409,
      cors
    );
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    phone: phone.e164,
    password,
    phone_confirm: true,
    user_metadata: { name, purpose: userPurpose },
  });

  if (createErr || !created?.user) {
    return jsonResponse({ error: 'Unable to create account right now. Please try again.' }, 500, cors);
  }

  // Record phone_verified = false explicitly since no SMS OTP was performed.
  await admin.from('customer_profiles').upsert(
    {
      id: created.user.id,
      name,
      phone: phone.e164,
      phone_verified: false,
      purpose: userPurpose,
    },
    { onConflict: 'id' }
  );

  return jsonResponse({ ok: true, user_id: created.user.id }, 201, cors);
});
