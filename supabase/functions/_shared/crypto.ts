// Shared cryptographic, validation, and request-safety helpers for Edge Functions.
// Never log raw phone numbers, OTP codes, passwords, completion tokens, or API keys.

const MAX_BODY_BYTES = 16 * 1024; // 16 KB hard limit on auth function JSON bodies

const COMMON_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password1',
  'password123',
  'qwerty123',
  'qwertyui',
  '11111111',
  '00000000',
  '87654321',
  'iloveyou',
  'welcome1',
  'admin123',
  'letmein1',
  'india123',
  'coimbatore',
]);

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function randomToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

export async function hashIdentifier(kind: 'phone' | 'ip' | 'tok', raw: string): Promise<string> {
  const pepper = Deno.env.get('OTP_HASH_PEPPER') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || 'default-pepper';
  return sha256Hex(`${kind}:${pepper}:${raw}`);
}

export function normalizeIndianPhone(input: unknown): { digits10: string; e164: string } | null {
  const digits = String(input ?? '').replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return { digits10: local, e164: `+91${local}` };
}

export function validatePassword(password: unknown): { ok: true } | { ok: false; error: string } {
  const pw = String(password ?? '');
  if (pw.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (pw.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  const lower = pw.toLowerCase().trim();
  if (COMMON_PASSWORDS.has(lower)) {
    return { ok: false, error: 'Please choose a stronger, less common password.' };
  }
  if (/^(.)\1+$/.test(pw)) {
    return { ok: false, error: 'Please choose a stronger password.' };
  }
  return { ok: true };
}

export function getClientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return 'unknown';
}

export async function readJsonWithLimit(
  req: Request,
  maxBytes = MAX_BODY_BYTES
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  const contentLength = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { ok: false, status: 413, error: 'Request body too large.' };
  }
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > maxBytes) {
      return { ok: false, status: 413, error: 'Request body too large.' };
    }
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'Invalid request payload.' };
    }
    return { ok: true, body: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON payload.' };
  }
}

export async function padTiming(startMs: number, minMs = 450): Promise<void> {
  const elapsed = Date.now() - startMs;
  if (elapsed < minMs) {
    await new Promise((r) => setTimeout(r, minMs - elapsed));
  }
}
