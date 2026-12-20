import { MAX_RECENTLY_VIEWED } from '@/shared/config/constants';

const RECENT_KEY = 'sl_recently_viewed_v1';

export function getRecentlyViewed() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function pushRecentlyViewed(propertyId) {
  if (!propertyId) return;
  const list = getRecentlyViewed().filter((id) => id !== propertyId);
  const next = [propertyId, ...list].slice(0, MAX_RECENTLY_VIEWED);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

