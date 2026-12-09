const KEY = 'sl_pending_action_v1';

export function setPendingAction(action) {
  localStorage.setItem(KEY, JSON.stringify(action));
}

export function getPendingAction() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearPendingAction() {
  localStorage.removeItem(KEY);
}

