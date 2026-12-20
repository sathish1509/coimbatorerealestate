import { isValidIndianPhone, toE164IndianPhone } from '@/shared/lib/validators';

export function parseGoogleMapsCoords(url) {
  if (!url) return null;
  const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) return { lat: atMatch[1], lng: atMatch[2] };
  const qMatch = url.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) return { lat: qMatch[1], lng: qMatch[2] };
  return null;
}

export function buildMapsDirectionsUrl(lat, lng, fallbackQuery = 'Coimbatore, Tamil Nadu') {
  if (lat && lng) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`;
}

export function buildWhatsAppLink(whatsappNumber, text = '') {
  const digits = String(whatsappNumber || '').replace(/\D/g, '');
  const waDigits = digits.length === 10 && /^[6-9]/.test(digits) ? `91${digits}` : digits;
  const base = `https://wa.me/${waDigits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function buildTelLink(phone) {
  if (isValidIndianPhone(phone)) {
    return `tel:${toE164IndianPhone(phone)}`;
  }
  const digits = String(phone || '').replace(/\D/g, '');
  return digits ? `tel:+${digits}` : 'tel:';
}

export function extractYouTubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}
