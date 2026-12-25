// Server-side Cloudflare Turnstile Siteverify API helper.
// TURNSTILE_SECRET_KEY must ONLY live in Edge Function secrets / backend env vars.

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export interface TurnstileVerificationResult {
  success: boolean;
  errorCodes?: string[];
  message?: string;
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string | null
): Promise<TurnstileVerificationResult> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY') || '';
  if (!secret) {
    return {
      success: false,
      message: 'Turnstile secret key is not configured on the server.',
    };
  }

  const cleaned = String(token || '').trim();
  if (!cleaned) {
    return { success: false, message: 'CAPTCHA token is required.' };
  }

  const form = new URLSearchParams();
  form.append('secret', secret);
  form.append('response', cleaned);
  if (remoteIp) form.append('remoteip', remoteIp);

  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    if (!res.ok) {
      return { success: false, message: 'Could not verify CAPTCHA with Cloudflare.' };
    }

    const data = await res.json();
    if (!data?.success) {
      return {
        success: false,
        errorCodes: Array.isArray(data?.['error-codes']) ? data['error-codes'] : [],
        message: 'CAPTCHA verification failed. Please try again.',
      };
    }

    return { success: true };
  } catch {
    return { success: false, message: 'Network error while verifying CAPTCHA.' };
  }
}
