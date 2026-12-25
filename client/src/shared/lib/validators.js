import { OTP_RESEND_SECONDS } from '@/shared/config/timing';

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

