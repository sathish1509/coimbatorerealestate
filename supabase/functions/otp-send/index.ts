// Edge Function: otp-send (verify_jwt = false)
// Accepts { phone, purpose: 'signup' | 'reset', turnstile_token }.
// - Verifies Cloudflare Turnstile server-side.
// - Validates Indian 10-digit mobile number.
// - Enforces per-phone (1/60s, 5/day), per-IP (20/hour), and global daily cap (OTP_DAILY_GLOBAL_CAP).
// - Anti-enumeration:
//   * signup + existing account -> returns generic { request_id, expires_in } without sending SMS.
//   * reset  + missing account  -> returns generic { request_id, expires_in } without sending SMS.
//   * reset  + admin account    -> returns generic { request_id, expires_in } without sending SMS.
// - Padded response timing to reduce enumeration side channels.
// - Never logs phone numbers, codes, tokens, or API keys.

import { getCorsHeaders } from '../_shared/cors.ts';
import { verifyTurnstileToken } from '../_shared/turnstile.ts';
import {
  getClientIp,
  hashIdentifier,
  normalizeIndianPhone,
  padTiming,
  readJsonWithLimit,
} from '../_shared/crypto.ts';
import { createServiceClient, findAuthUserByIndianPhone, isAdminAccount } from '../_shared/adminClient.ts';
import { getOtpProvider, type OtpPurpose } from '../_shared/otpProvider.ts';

const OTP_EXPIRY_SECONDS = 300;
const PER_PHONE_COOLDOWN_SECONDS = 60;
const PER_PHONE_DAILY_LIMIT = 5;
const PER_IP_HOURLY_LIMIT = 20;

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

  const phone = normalizeIndianPhone(parsed.body.phone);
  const purposeRaw = String(parsed.body.purpose || '').trim().toLowerCase();
  const turnstileToken = String(parsed.body.turnstile_token || '').trim();

  if (!phone) {
    return jsonResponse({ error: 'Please enter a valid 10-digit Indian mobile number.' }, 400, cors);
  }
  if (purposeRaw !== 'signup' && purposeRaw !== 'reset') {
    return jsonResponse({ error: 'Invalid verification purpose.' }, 400, cors);
  }
  const purpose: OtpPurpose = purposeRaw;

  const clientIp = getClientIp(req);
  const captcha = await verifyTurnstileToken(turnstileToken, clientIp === 'unknown' ? null : clientIp);
  if (!captcha.success) {
    return jsonResponse({ error: 'Security verification failed. Please try again.' }, 400, cors);
  }

  const admin = createServiceClient();
  const phoneHash = await hashIdentifier('phone', phone.e164);
  const ipHash = await hashIdentifier('ip', clientIp);
  const now = Date.now();

  // Rate limit: per phone (1 per 60s)
  const { count: recentPhoneCount } = await admin
    .from('otp_requests')
    .select('id', { count: 'exact', head: true })
    .eq('phone_hash', phoneHash)
    .gte('created_at', new Date(now - PER_PHONE_COOLDOWN_SECONDS * 1000).toISOString());

  if ((recentPhoneCount || 0) >= 1) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Please wait 60 seconds before requesting another code.' }, 429, cors);
  }

  // Rate limit: per phone (5 per 24h)
  const { count: dailyPhoneCount } = await admin
    .from('otp_requests')
    .select('id', { count: 'exact', head: true })
    .eq('phone_hash', phoneHash)
    .gte('created_at', new Date(now - 24 * 60 * 60 * 1000).toISOString());

  if ((dailyPhoneCount || 0) >= PER_PHONE_DAILY_LIMIT) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Unable to send a code right now. Please try again later.' }, 429, cors);
  }

  // Rate limit: per IP (20 per hour)
  const { count: hourlyIpCount } = await admin
    .from('otp_requests')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', ipHash)
    .gte('created_at', new Date(now - 60 * 60 * 1000).toISOString());

  if ((hourlyIpCount || 0) >= PER_IP_HOURLY_LIMIT) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Unable to send a code right now. Please try again later.' }, 429, cors);
  }

  // Check whether account exists to prevent enumeration & avoid sending unnecessary SMS
  const existingUser = await findAuthUserByIndianPhone(admin, phone.e164);
  const existingIsAdmin = existingUser ? await isAdminAccount(admin, existingUser.id) : false;

  const shouldSuppress =
    (purpose === 'signup' && Boolean(existingUser)) ||
    (purpose === 'reset' && (!existingUser || existingIsAdmin));

  const expiresAtIso = new Date(now + OTP_EXPIRY_SECONDS * 1000).toISOString();

  if (shouldSuppress) {
    // Store a suppressed placeholder so otp-verify returns uniform invalid_code and rate limits still apply.
    const fakeRequestId = `req_${crypto.randomUUID()}`;
    await admin.from('otp_requests').insert({
      request_id: fakeRequestId,
      phone_hash: phoneHash,
      ip_hash: ipHash,
      purpose,
      status: 'suppressed',
      attempts: 0,
      expires_at: expiresAtIso,
    });
    await padTiming(startMs);
    return jsonResponse({ request_id: fakeRequestId, expires_in: OTP_EXPIRY_SECONDS }, 200, cors);
  }

  // Global daily cap (atomic increment via RPC)
  const globalCap = Math.max(1, Number(Deno.env.get('OTP_DAILY_GLOBAL_CAP') || '200') || 200);
  const todayUtc = new Date().toISOString().slice(0, 10);
  const { data: underCap, error: capErr } = await admin.rpc('increment_otp_daily_counter', {
    p_day: todayUtc,
    p_cap: globalCap,
  });

  if (capErr || underCap !== true) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Unable to send a code right now. Please try again later.' }, 429, cors);
  }

  const provider = getOtpProvider();
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const suppliedKey = String(
    parsed.body.idempotency_key || req.headers.get('idempotency-key') || ''
  ).trim();
  const idempotencyKey = UUID_RE.test(suppliedKey) ? suppliedKey : crypto.randomUUID();
  const sent = await provider.send({
    digits10: phone.digits10,
    purpose,
    idempotencyKey,
  });

  if (!sent.ok) {
    await padTiming(startMs);
    if (
      sent.code === 'rate_limit' ||
      sent.code === 'phone_hourly_limit' ||
      sent.code === 'phone_daily_limit' ||
      sent.code === 'trial_used_up'
    ) {
      return jsonResponse({ error: sent.message }, 429, cors);
    }
    if (sent.code === 'trial_restricted') {
      return jsonResponse({ error: sent.message }, 403, cors);
    }
    if (sent.code === 'sending_unavailable') {
      return jsonResponse({ error: sent.message }, 503, cors);
    }
    return jsonResponse({ error: 'Unable to send a code right now. Please try again later.' }, 502, cors);
  }

  const realExpiresAt = new Date(now + sent.expiresIn * 1000).toISOString();
  const { error: insErr } = await admin.from('otp_requests').insert({
    request_id: sent.requestId,
    phone_hash: phoneHash,
    ip_hash: ipHash,
    purpose,
    status: 'sent',
    attempts: 0,
    expires_at: realExpiresAt,
  });

  if (insErr) {
    await padTiming(startMs);
    return jsonResponse({ error: 'Unable to send a code right now. Please try again later.' }, 500, cors);
  }

  await padTiming(startMs);
  return jsonResponse({ request_id: sent.requestId, expires_in: sent.expiresIn }, 200, cors);
});
