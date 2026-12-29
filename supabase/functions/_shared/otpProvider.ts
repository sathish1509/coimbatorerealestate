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
  expiresAt?: string;
}

export type OtpErrorCode =
  | 'invalid_code'
  | 'already_verified'
  | 'expired'
  | 'rate_limit'
  | 'phone_hourly_limit'
  | 'phone_daily_limit'
  | 'trial_restricted'
  | 'trial_used_up'
  | 'sending_unavailable'
  | 'provider_error';

export interface OtpErrorResult {
  ok: false;
  code: OtpErrorCode;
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

export function parseExpiresIn(data: Record<string, unknown>, nowMs = Date.now()): {
  expiresIn: number;
  expiresAt?: string;
} {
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
  return { expiresIn: DEFAULT_EXPIRY_SECONDS };
}

export function mapDiOtpSendError(status: number, errCode: string): OtpErrorResult {
  switch (errCode) {
    case 'phone_hourly_limit':
      return { ok: false, code: 'phone_hourly_limit', message: 'Too many OTP requests for this number this hour. Please try again later.' };
    case 'phone_daily_limit':
      return { ok: false, code: 'phone_daily_limit', message: 'Daily OTP limit reached for this number. Please try again tomorrow.' };
    case 'trial_restricted':
      return { ok: false, code: 'trial_restricted', message: 'OTP sending is currently restricted to the verified test number.' };
    case 'trial_used_up':
      return { ok: false, code: 'trial_used_up', message: 'OTP sending quota has been used up.' };
    case 'sending_unavailable':
      return { ok: false, code: 'sending_unavailable', message: 'SMS delivery is temporarily unavailable. Please try again shortly.' };
    default:
      if (status === 429) {
        return { ok: false, code: 'rate_limit', message: 'Too many requests. Please try again later.' };
      }
      if (status === 503) {
        return { ok: false, code: 'sending_unavailable', message: 'SMS delivery is temporarily unavailable. Please try again shortly.' };
      }
      return { ok: false, code: 'provider_error', message: 'Unable to send verification code.' };
  }
}

export function mapDiOtpVerifyError(status: number, errCode: string): OtpErrorResult {
  if (status === 409 || errCode === 'already_verified') {
    return { ok: false, code: 'already_verified', message: 'This code was already verified once.' };
  }
  if (status === 410 || errCode === 'expired' || errCode.includes('expired')) {
    return { ok: false, code: 'expired', message: 'This verification code has expired.' };
  }
  if (status === 429 || errCode === 'too_many_attempts' || errCode.includes('rate')) {
    return { ok: false, code: 'rate_limit', message: 'Too many attempts. Please request a new code.' };
  }
  if (status === 404 || errCode === 'not_found' || status === 400 || errCode === 'invalid_code') {
    return { ok: false, code: 'invalid_code', message: 'Invalid verification code.' };
  }
  return { ok: false, code: 'provider_error', message: 'Unable to verify code right now.' };
}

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

        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          const errObj = (data?.error || {}) as Record<string, unknown>;
          const errCode = String(errObj.code || '').toLowerCase();
          return mapDiOtpSendError(res.status, errCode);
        }

        const requestId = typeof data?.request_id === 'string' ? data.request_id : '';
        if (!requestId) {
          return { ok: false, code: 'provider_error', message: 'Unable to send verification code.' };
        }

        const { expiresIn, expiresAt } = parseExpiresIn(data);
        return { ok: true, requestId, expiresIn, expiresAt };
      } catch {
        return { ok: false, code: 'sending_unavailable', message: 'Unable to send verification code.' };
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

        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (res.ok && data?.verified === true) {
          return { ok: true };
        }
        if (res.ok) {
          return { ok: false, code: 'provider_error', message: 'Unable to verify code right now.' };
        }

        const errObj = (data?.error || {}) as Record<string, unknown>;
        const errCode = String(errObj.code || '').toLowerCase();
        return mapDiOtpVerifyError(res.status, errCode);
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
      return {
        ok: true,
        requestId,
        expiresIn: DEFAULT_EXPIRY_SECONDS,
        expiresAt: new Date(Date.now() + DEFAULT_EXPIRY_SECONDS * 1000).toISOString(),
      };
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
