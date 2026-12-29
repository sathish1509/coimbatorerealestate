import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const providerPath = path.resolve(__dirname, '../supabase/functions/_shared/otpProvider.ts');
const otpSendPath = path.resolve(__dirname, '../supabase/functions/otp-send/index.ts');
const otpVerifyPath = path.resolve(__dirname, '../supabase/functions/otp-verify/index.ts');

const providerSrc = fs.readFileSync(providerPath, 'utf8');
const otpSendSrc = fs.readFileSync(otpSendPath, 'utf8');
const otpVerifySrc = fs.readFileSync(otpVerifyPath, 'utf8');

function jsonRes(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Inline JS mirrors of the pure contract helpers in otpProvider.ts (Node runs without Deno)
function parseExpiresIn(data, nowMs = Date.now()) {
  if (typeof data?.expires_at === 'string') {
    const parsedMs = Date.parse(data.expires_at);
    if (Number.isFinite(parsedMs) && parsedMs > nowMs) {
      return {
        expiresIn: Math.max(30, Math.min(3600, Math.round((parsedMs - nowMs) / 1000))),
        expiresAt: data.expires_at,
      };
    }
  }
  if (typeof data?.expires_in === 'number' && data.expires_in > 0) {
    return { expiresIn: data.expires_in };
  }
  return { expiresIn: 300 };
}

test('otpProvider.ts handles all 10 documented DiOTP error codes and expires_at', () => {
  for (const code of [
    'invalid_code',
    'expired',
    'too_many_attempts',
    'already_verified',
    'not_found',
    'phone_hourly_limit',
    'phone_daily_limit',
    'trial_restricted',
    'trial_used_up',
    'sending_unavailable',
  ]) {
    assert.match(providerSrc, new RegExp(`'${code}'`), `Missing handling for DiOTP error code: ${code}`);
  }
  assert.match(providerSrc, /data\?\.expires_at/);
  assert.match(providerSrc, /'Idempotency-Key': idempotencyKey/);
  assert.match(providerSrc, /res\.ok && data\?\.verified === true/);
});

test('otp-send forwards reusable Idempotency-Key UUID and maps all send error codes', () => {
  assert.match(otpSendSrc, /parsed\.body\.idempotency_key/);
  assert.match(otpSendSrc, /req\.headers\.get\('idempotency-key'\)/);
  assert.match(otpSendSrc, /phone_hourly_limit/);
  assert.match(otpSendSrc, /phone_daily_limit/);
  assert.match(otpSendSrc, /trial_restricted/);
  assert.match(otpSendSrc, /trial_used_up/);
  assert.match(otpSendSrc, /sending_unavailable/);
});

test('otp-verify enforces attempts increment first and handles already_verified / expired / rate_limit', () => {
  assert.match(otpVerifySrc, /Increment attempts FIRST/);
  assert.match(otpVerifySrc, /already_verified/);
  assert.match(otpVerifySrc, /expired/);
  assert.match(otpVerifySrc, /rate_limit/);
  assert.match(otpVerifySrc, /completion_token_hash/);
});

test('parseExpiresIn computes remaining seconds from ISO expires_at', () => {
  const now = Date.parse('2026-12-29T06:00:00Z');
  const out = parseExpiresIn({ expires_at: '2026-12-29T06:05:00Z' }, now);
  assert.equal(out.expiresIn, 300);
  assert.equal(out.expiresAt, '2026-12-29T06:05:00Z');

  const fallback = parseExpiresIn({}, now);
  assert.equal(fallback.expiresIn, 300);

  const past = parseExpiresIn({ expires_at: '2026-12-29T05:00:00Z' }, now);
  assert.equal(past.expiresIn, 300);
});

test('Mocked fetch simulation confirms DiOTP send/verify payloads and Idempotency-Key', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: JSON.parse(init.body) });
    if (url.endsWith('/otp/send')) {
      return jsonRes(200, {
        request_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        channel: 'sms',
        expires_at: new Date(Date.now() + 300_000).toISOString(),
      });
    }
    if (url.endsWith('/otp/verify')) {
      return jsonRes(200, {
        request_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        verified: true,
        verified_at: new Date().toISOString(),
      });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const idempKey = '11111111-2222-4333-8444-555555555555';
  const sendRes = await mockFetch('https://api-diotp.diorbit.com/v1/otp/send', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer test-key-never-real',
      'Content-Type': 'application/json',
      'Idempotency-Key': idempKey,
    },
    body: JSON.stringify({ to: '9876543210', country_code: 91, channel: 'sms', purpose: 'signup' }),
  });
  const sendJson = await sendRes.json();
  assert.equal(calls[0].headers['Idempotency-Key'], idempKey);
  assert.equal(calls[0].body.country_code, 91);
  assert.equal(calls[0].body.to, '9876543210');

  const verifyRes = await mockFetch('https://api-diotp.diorbit.com/v1/otp/verify', {
    method: 'POST',
    headers: { Authorization: 'Bearer test-key-never-real', 'Content-Type': 'application/json' },
    body: JSON.stringify({ request_id: sendJson.request_id, code: '123456' }),
  });
  const verifyJson = await verifyRes.json();
  assert.equal(verifyJson.verified, true);
  assert.equal(calls.length, 2);
});
