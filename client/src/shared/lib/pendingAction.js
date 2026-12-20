import { PENDING_ACTION_MAX_MINUTES } from '@/shared/config/timing';

const KEY = 'sl_pending_action_v1';

export function setPendingAction(action) {
  const payload = {
    ...action,
    createdAt: typeof action?.createdAt === 'number' ? action.createdAt : Date.now(),
  };
  localStorage.setItem(KEY, JSON.stringify(payload));
}

export function getPendingAction(currentUserId = null) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      localStorage.removeItem(KEY);
      return null;
    }

    const maxAgeMs = PENDING_ACTION_MAX_MINUTES * 60 * 1000;
    const createdAt = Number(parsed.createdAt || 0);
    if (!createdAt || Date.now() - createdAt > maxAgeMs) {
      localStorage.removeItem(KEY);
      return null;
    }

    if (currentUserId && parsed.userId && parsed.userId !== currentUserId) {
      localStorage.removeItem(KEY);
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingAction() {
  localStorage.removeItem(KEY);
}
