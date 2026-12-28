import { OTP_RESEND_SECONDS, PASSWORD_MIN_LENGTH } from '@/shared/config/timing';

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
  'letmein1',
  'india123',
  'coimbatore',
]);

export function validatePassword(password) {
  const pw = String(password || '');
  if (pw.length < PASSWORD_MIN_LENGTH) {
    return { ok: false, error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.` };
  }
  if (pw.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  if (COMMON_PASSWORDS.has(pw.toLowerCase().trim()) || /^admin\d*$/i.test(pw.trim())) {
    return { ok: false, error: 'Please choose a stronger, less common password.' };
  }
  if (/^(.)\1+$/.test(pw)) {
    return { ok: false, error: 'Please choose a stronger password.' };
  }
  return { ok: true, error: null };
}

export function getPasswordStrength(password) {
  const pw = String(password || '');
  if (!pw) return { score: 0, label: '', color: 'bg-[#E7E2D6]' };
  let score = 0;
  if (pw.length >= PASSWORD_MIN_LENGTH) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 1;
  const check = validatePassword(pw);
  if (!check.ok) return { score: 1, label: 'Weak', color: 'bg-[#C0392B]' };
  if (score <= 2) return { score: 2, label: 'Fair', color: 'bg-[#D97706]' };
  if (score <= 3) return { score: 3, label: 'Good', color: 'bg-[#2E7D5B]' };
  return { score: 4, label: 'Strong', color: 'bg-[#12332A]' };
}

export function normalizeIndianPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function isValidIndianPhone(phone) {
  return /^[6-9]\d{9}$/.test(normalizeIndianPhone(phone));
}

export function toE164IndianPhone(phone) {
  return `+91${normalizeIndianPhone(phone)}`;
}

export function mapOtpError(err) {
  const msg = String(err?.message || '').toLowerCase();
  const status = err?.status;

  if (msg.includes('failed to fetch') || msg.includes('network') || msg.includes('timeout')) {
    return 'Network error. Please check your internet connection and try again.';
  }
  if (msg.includes('captcha') || msg.includes('turnstile')) {
    return 'Please confirm you are not a robot and try again.';
  }
  if (status === 429 || msg.includes('rate limit') || msg.includes('too many')) {
    return `Too many OTP requests. Please wait ${OTP_RESEND_SECONDS} seconds and try again.`;
  }
  if (msg.includes('expired') || msg.includes('otp_expired')) {
    return 'This verification code has expired. Please tap Resend code.';
  }
  if (msg.includes('invalid') && (msg.includes('token') || msg.includes('otp') || msg.includes('code'))) {
    return 'Incorrect verification code. Please check the 6-digit code and try again.';
  }
  if (msg.includes('sms') || msg.includes('provider') || msg.includes('delivery')) {
    return 'Could not deliver the OTP SMS right now. Please try again shortly.';
  }
  if (msg.includes('phone')) {
    return 'Please enter a valid 10-digit Indian mobile number.';
  }
  return 'Something went wrong. Please try again.';
}

export function isValidPincode(pincode) {
  if (!pincode) return true;
  return /^[0-9]{6}$/.test(String(pincode).trim());
}

export function isValidYouTubeUrl(url) {
  if (!url || !String(url).trim()) return true;
  return /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)[\w-]+/i.test(
    String(url).trim()
  );
}

