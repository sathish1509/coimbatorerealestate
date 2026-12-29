// Edge Function: otp-verify (verify_jwt = false)
// Accepts { request_id, code }.
// - Rejects expired, used, blocked, or attempts >= 5 (increments attempts BEFORE calling provider).
// - Calls OTP provider verify (DiOTP or mock).
// - On success, marks status='verified', sets short completion expiry (10 min), and returns a
//   one-time random completion_token (stored ONLY as a hash).
// - Does NOT create a session. Never logs codes or tokens.

import { getCorsHeaders } from '../_shared/cors.ts';
import {
  hashIdentifier,
  padTiming,
  randomToken,
  readJsonWithLimit,
} from '../_shared/crypto.ts';
import { createServiceClient } from '../_shared/adminClient.ts';
import { getOtpProvider } from '../_shared/otpProvider.ts';

const MAX_ATTEMPTS = 5;
const COMPLETION_EXPIRY_MINUTES = 10;

function jsonResponse(body: Record<string, unknown>, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  const startMs = Date.now();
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

  const requestId = String(parsed.body.request_id || '').trim();
  const code = String(parsed.body.code || '').replace(/\D/g, '');

  if (!requestId || requestId.length > 128 || code.length !== 6) {
    return jsonResponse({ error: 'Please enter a valid 6-digit verification code.' }, 400, cors);
  }

  const admin = createServiceClient();
  const { data: row, error: fetchErr } = await admin
    .from('otp_requests')
    .select('id, request_id, status, attempts, expires_at, purpose')
    .eq('request_id', requestId)
    .maybeSingle();

  if (fetchErr || !row) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Invalid verification code.' }, 400, cors);
  }

  if (row.status === 'used' || row.status === 'verified') {
    await padTiming(startMs);
    return jsonResponse({ error: 'This verification request has already been used.' }, 400, cors);
  }

  if (row.status === 'blocked' || row.attempts >= MAX_ATTEMPTS) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Too many wrong attempts. Please request a new code.' }, 429, cors);
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await admin.from('otp_requests').update({ status: 'expired' }).eq('id', row.id);
    await padTiming(startMs);
    return jsonResponse({ error: 'This verification code has expired.' }, 410, cors);
  }

  // Increment attempts FIRST to prevent race-condition brute forcing.
  const nextAttempts = row.attempts + 1;
  const { data: updatedAttempt, error: updErr } = await admin
    .from('otp_requests')
    .update({
      attempts: nextAttempts,
      status: nextAttempts >= MAX_ATTEMPTS && row.status === 'suppressed' ? 'blocked' : row.status,
    })
    .eq('id', row.id)
    .eq('attempts', row.attempts)
    .in('status', ['sent', 'suppressed'])
    .select('id')
    .maybeSingle();

  if (updErr || !updatedAttempt) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Please try verifying again.' }, 409, cors);
  }

  // Suppressed requests (existing phone on signup or missing/admin phone on reset) never pass verification.
  if (row.status === 'suppressed') {
    await padTiming(startMs);
    return jsonResponse({ error: 'Invalid verification code.' }, 400, cors);
  }

  const provider = getOtpProvider();
  const verified = await provider.verify({ requestId: row.request_id, code });

  if (!verified.ok) {
    if (verified.code === 'already_verified') {
      await admin.from('otp_requests').update({ status: 'used' }).eq('id', row.id);
      await padTiming(startMs);
      return jsonResponse({ error: 'This verification code has already been used.' }, 409, cors);
    }
    if (verified.code === 'expired') {
      await admin.from('otp_requests').update({ status: 'expired' }).eq('id', row.id);
      await padTiming(startMs);
      return jsonResponse({ error: 'This verification code has expired.' }, 410, cors);
    }
    if (verified.code === 'rate_limit' || nextAttempts >= MAX_ATTEMPTS) {
      await admin.from('otp_requests').update({ status: 'blocked' }).eq('id', row.id);
      await padTiming(startMs);
      return jsonResponse({ error: 'Too many wrong attempts. Please request a new code.' }, 429, cors);
    }
    await padTiming(startMs);
    return jsonResponse({ error: 'Invalid verification code.' }, 400, cors);
  }

  const completionToken = randomToken(32);
  const completionTokenHash = await hashIdentifier('tok', completionToken);
  const completionExpiresAt = new Date(Date.now() + COMPLETION_EXPIRY_MINUTES * 60 * 1000).toISOString();

  const { error: markErr } = await admin
    .from('otp_requests')
    .update({
      status: 'verified',
      completion_token_hash: completionTokenHash,
      verified_at: new Date().toISOString(),
      completion_expires_at: completionExpiresAt,
    })
    .eq('id', row.id)
    .eq('status', 'sent');

  if (markErr) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Unable to complete verification. Please try again.' }, 500, cors);
  }

  await padTiming(startMs);
  return jsonResponse(
    {
      completion_token: completionToken,
      expires_in: COMPLETION_EXPIRY_MINUTES * 60,
    },
    200,
    cors
  );
});
