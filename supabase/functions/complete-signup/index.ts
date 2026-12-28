// Edge Function: complete-signup (verify_jwt = false)
// Accepts { completion_token, phone, password, name, purpose }.
// - Must match a verified, unused otp_requests row with purpose = 'signup' and matching phone_hash (constant-time).
// - Validates password rules (min 8 chars, rejects common passwords).
// - Creates user via Supabase Admin API (phone_confirm: true, password set, minimal metadata).
// - Blocks existing users and never touches admin accounts.
// - Marks otp_requests row as 'used' atomically.
// - Client then signs in using signInWithPassword({ phone: '+91XXXXXXXXXX', password }).

import { getCorsHeaders } from '../_shared/cors.ts';
import {
  constantTimeEqual,
  hashIdentifier,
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

  const completionToken = String(parsed.body.completion_token || '').trim();
  const phone = normalizeIndianPhone(parsed.body.phone);
  const password = String(parsed.body.password || '');
  const name = String(parsed.body.name || '').trim().slice(0, 100);
  const userPurpose = parsed.body.purpose === 'sell' ? 'sell' : 'buy';

  if (!completionToken || completionToken.length < 32) {
    return jsonResponse({ error: 'Invalid or expired verification session.' }, 400, cors);
  }
  if (!phone) {
    return jsonResponse({ error: 'Please enter a valid 10-digit Indian mobile number.' }, 400, cors);
  }
  if (!name) {
    return jsonResponse({ error: 'Please enter your full name.' }, 400, cors);
  }

  const pwCheck = validatePassword(password);
  if (!pwCheck.ok) {
    return jsonResponse({ error: pwCheck.error }, 400, cors);
  }

  const admin = createServiceClient();
  const tokenHash = await hashIdentifier('tok', completionToken);
  const phoneHash = await hashIdentifier('phone', phone.e164);

  const { data: reqRow, error: fetchErr } = await admin
    .from('otp_requests')
    .select('id, phone_hash, purpose, status, completion_expires_at')
    .eq('completion_token_hash', tokenHash)
    .maybeSingle();

  if (fetchErr || !reqRow) {
    return jsonResponse({ error: 'Invalid or expired verification session.' }, 400, cors);
  }
  if (reqRow.purpose !== 'signup' || reqRow.status !== 'verified') {
    return jsonResponse({ error: 'Invalid or expired verification session.' }, 400, cors);
  }
  if (!reqRow.completion_expires_at || new Date(reqRow.completion_expires_at).getTime() <= Date.now()) {
    await admin.from('otp_requests').update({ status: 'expired' }).eq('id', reqRow.id);
    return jsonResponse({ error: 'Verification session expired. Please verify your number again.' }, 410, cors);
  }
  if (!constantTimeEqual(reqRow.phone_hash, phoneHash)) {
    return jsonResponse({ error: 'Verification session does not match this phone number.' }, 403, cors);
  }

  // Never touch an existing user or admin account
  const existing = await findAuthUserByIndianPhone(admin, phone.e164);
  if (existing) {
    const adminUser = await isAdminAccount(admin, existing.id);
    await admin.from('otp_requests').update({ status: 'used', used_at: new Date().toISOString() }).eq('id', reqRow.id);
    return jsonResponse(
      { error: adminUser ? 'This action is not permitted for this account.' : 'Unable to complete signup. Please try signing in.' },
      409,
      cors
    );
  }

  // Consume token atomically before creating the user to prevent replay races
  const { data: consumed, error: consumeErr } = await admin
    .from('otp_requests')
    .update({ status: 'used', used_at: new Date().toISOString() })
    .eq('id', reqRow.id)
    .eq('status', 'verified')
    .select('id')
    .maybeSingle();

  if (consumeErr || !consumed) {
    return jsonResponse({ error: 'This verification session has already been used.' }, 409, cors);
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

  // Ensure customer_profiles row exists (handle_new_user trigger normally inserts it; upsert is idempotent)
  await admin.from('customer_profiles').upsert(
    {
      id: created.user.id,
      name,
      phone: phone.e164,
      phone_verified: true,
      purpose: userPurpose,
    },
    { onConflict: 'id' }
  );

  return jsonResponse({ ok: true, user_id: created.user.id }, 201, cors);
});
