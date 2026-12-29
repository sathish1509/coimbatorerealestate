// Pluggable server-side OTP provider interface.
// Supports DiOTP (official API by Diorbit Technologies) and a mock provider for local testing.
// New providers can be added by implementing OtpProvider and registering in getOtpProvider().

export type OtpPurpose = 'signup' | 'reset';

export interface OtpSendInput {
  digits10: string;
  purpose: OtpPurpose;
  idempotencyKey: string;
}

export interface OtpSendResult {
  ok: true;
  requestId: string;
  expiresIn: number;
}

export interface OtpErrorResult {
  ok: false;
  code: 'invalid_code' | 'already_verified' | 'expired' | 'rate_limit' | 'provider_error';
  message: string;
}

export interface OtpVerifyInput {
  requestId: string;
  code: string;
}

export interface OtpVerifyResult {
  ok: true;
}

export interface OtpProvider {
  readonly name: string;
  send(input: OtpSendInput): Promise<OtpSendResult | OtpErrorResult>;
  verify(input: OtpVerifyInput): Promise<OtpVerifyResult | OtpErrorResult>;
}

const DEFAULT_EXPIRY_SECONDS = 300; // 5 minutes

export function createDiOtpProvider(): OtpProvider {
  const baseUrl = (Deno.env.get('DIOTP_BASE_URL') || 'https://api-diotp.diorbit.com/v1').replace(/\/+$/, '');
  const apiKey = Deno.env.get('DIOTP_API_KEY') || '';
  const template = Deno.env.get('DIOTP_TEMPLATE') || '';

  return {
    name: 'diotp',
    async send({ digits10, purpose, idempotencyKey }) {
      if (!apiKey) {
        return { ok: false, code: 'provider_error', message: 'OTP service is not configured.' };
      }
      const payload: Record<string, unknown> = {
        to: digits10,
        country_code: 91,
        channel: 'sms',
        purpose,
        digits: 6,
      };
      if (template) payload.template = template;

      try {
        const res = await fetch(`${baseUrl}/otp/send`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 429) {
            return { ok: false, code: 'rate_limit', message: 'Too many requests. Please try again later.' };
          }
          return { ok: false, code: 'provider_error', message: 'Unable to send verification code.' };
        }

        const requestId = typeof data?.request_id === 'string' ? data.request_id : '';
        if (!requestId) {
          return { ok: false, code: 'provider_error', message: 'Unable to send verification code.' };
        }

        const expiresIn =
          typeof data?.expires_in === 'number' && data.expires_in > 0
            ? data.expires_in
            : DEFAULT_EXPIRY_SECONDS;

        return { ok: true, requestId, expiresIn };
      } catch {
        return { ok: false, code: 'provider_error', message: 'Unable to send verification code.' };
      }
    },

    async verify({ requestId, code }) {
      if (!apiKey) {
        return { ok: false, code: 'provider_error', message: 'OTP service is not configured.' };
      }
      try {
        const res = await fetch(`${baseUrl}/otp/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ request_id: requestId, code }),
        });

        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.verified === true) {
          return { ok: true };
        }
        if (res.ok) {
          return { ok: false, code: 'provider_error', message: 'Unable to verify code right now.' };
        }

        const errCode = String(data?.error?.code || '').toLowerCase();

        if (res.status === 409 || errCode === 'already_verified') {
          return { ok: false, code: 'already_verified', message: 'This code was already verified once.' };
        }
        if (res.status === 410 || errCode === 'expired' || errCode.includes('expired')) {
          return { ok: false, code: 'expired', message: 'This verification code has expired.' };
        }
        if (res.status === 429 || errCode === 'too_many_attempts' || errCode.includes('rate')) {
          return { ok: false, code: 'rate_limit', message: 'Too many attempts. Please request a new code.' };
        }
        if (res.status === 404 || errCode === 'not_found' || res.status === 400 || errCode === 'invalid_code') {
          return { ok: false, code: 'invalid_code', message: 'Invalid verification code.' };
        }
        return { ok: false, code: 'provider_error', message: 'Unable to verify code right now.' };
      } catch {
        return { ok: false, code: 'provider_error', message: 'Unable to verify code right now.' };
      }
    },
  };
}

export function createMockOtpProvider(): OtpProvider {
  return {
    name: 'mock',
    async send() {
      const requestId = `mock_${crypto.randomUUID()}`;
      return { ok: true, requestId, expiresIn: DEFAULT_EXPIRY_SECONDS };
    },
    async verify({ code }) {
      if (String(code).trim() === '123456') {
        return { ok: true };
      }
      return { ok: false, code: 'invalid_code', message: 'Invalid verification code.' };
    },
  };
}

export function getOtpProvider(): OtpProvider {
  const name = (Deno.env.get('OTP_PROVIDER') || 'diotp').trim().toLowerCase();
  if (name === 'mock') return createMockOtpProvider();
  return createDiOtpProvider();
}
