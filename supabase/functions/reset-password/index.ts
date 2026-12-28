// Edge Function: reset-password (verify_jwt = false)
// Accepts { completion_token, phone, new_password }.
// - Must match a verified, unused otp_requests row with purpose = 'reset' and matching phone_hash (constant-time).
// - Validates password rules (min 8 chars, rejects common passwords).
// - Rejects admin accounts strictly.
// - Updates password via Supabase Admin API, attempts to sign out other sessions, marks token used atomically.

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
  const newPassword = String(parsed.body.new_password || '');

  if (!completionToken || completionToken.length < 32) {
    return jsonResponse({ error: 'Invalid or expired verification session.' }, 400, cors);
  }
  if (!phone) {
    return jsonResponse({ error: 'Please enter a valid 10-digit Indian mobile number.' }, 400, cors);
  }

  const pwCheck = validatePassword(newPassword);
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
  if (reqRow.purpose !== 'reset' || reqRow.status !== 'verified') {
    return jsonResponse({ error: 'Invalid or expired verification session.' }, 400, cors);
  }
  if (!reqRow.completion_expires_at || new Date(reqRow.completion_expires_at).getTime() <= Date.now()) {
    await admin.from('otp_requests').update({ status: 'expired' }).eq('id', reqRow.id);
    return jsonResponse({ error: 'Verification session expired. Please verify your number again.' }, 410, cors);
  }
  if (!constantTimeEqual(reqRow.phone_hash, phoneHash)) {
    return jsonResponse({ error: 'Verification session does not match this phone number.' }, 403, cors);
  }

  const existing = await findAuthUserByIndianPhone(admin, phone.e164);
  if (!existing) {
    await admin.from('otp_requests').update({ status: 'used', used_at: new Date().toISOString() }).eq('id', reqRow.id);
    return jsonResponse({ error: 'Unable to reset password. Please try again.' }, 400, cors);
  }

  // Strictly block admin accounts from using customer phone password reset
  if (await isAdminAccount(admin, existing.id)) {
    await admin.from('otp_requests').update({ status: 'used', used_at: new Date().toISOString() }).eq('id', reqRow.id);
    return jsonResponse({ error: 'This action is not permitted for this account.' }, 403, cors);
  }

  // Consume token atomically before updating password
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

  const { error: updateErr } = await admin.auth.admin.updateUserById(existing.id, {
    password: newPassword,
  });

  if (updateErr) {
    return jsonResponse({ error: 'Unable to update password right now. Please try again.' }, 500, cors);
  }

  // Invalidate existing sessions where supported by Supabase Admin API
  try {
    await admin.auth.admin.signOut(existing.id, 'global');
  } catch {
    // Non-fatal if API version does not support admin.signOut(userId, 'global')
  }

  return jsonResponse({ ok: true }, 200, cors);
});
