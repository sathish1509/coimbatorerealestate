import { IS_MOCK_MODE } from '@/shared/config/env';
import { USER_ROLES } from '@/shared/config/constants';
import { CUSTOMER_SESSION_MAX_DAYS } from '@/shared/config/timing';
import { clearPendingAction } from '@/shared/lib/pendingAction';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { mockStore } from '@/shared/services/mockStore';

const CUSTOMER_LOGIN_AT_KEY = 'sl_customer_login_at_v1';
const AUTH_SYNC_CHANNEL = 'sl-public-auth-sync';
const AUTH_SIGNOUT_PING_KEY = 'sl_public_signout_ping_v1';

const authListeners = new Set();

function notifyMockAuth(session) {
  authListeners.forEach((cb) => cb(session));
}

export function recordCustomerLoginAt(ts = Date.now()) {
  try {
    localStorage.setItem(CUSTOMER_LOGIN_AT_KEY, String(ts));
  } catch {
    // ignore storage errors
  }
}

export function getCustomerLoginAt() {
  try {
    const raw = localStorage.getItem(CUSTOMER_LOGIN_AT_KEY);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function clearCustomerLoginAt() {
  try {
    localStorage.removeItem(CUSTOMER_LOGIN_AT_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isCustomerSessionExpired(now = Date.now()) {
  const loginAt = getCustomerLoginAt();
  if (!loginAt) return true;
  if (loginAt > now + 60_000) return true;
  const maxAgeMs = CUSTOMER_SESSION_MAX_DAYS * 24 * 60 * 60 * 1000;
  return now - loginAt > maxAgeMs;
}

export function broadcastPublicSignOut() {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(AUTH_SYNC_CHANNEL);
      ch.postMessage({ type: 'SIGN_OUT', at: Date.now() });
      ch.close();
    }
    localStorage.setItem(AUTH_SIGNOUT_PING_KEY, String(Date.now()));
  } catch {
    // ignore broadcast errors
  }
}

export function subscribePublicAuthSync(onRemoteSignOut) {
  const cleanups = [];
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(AUTH_SYNC_CHANNEL);
    ch.onmessage = (e) => {
      if (e?.data?.type === 'SIGN_OUT') onRemoteSignOut();
    };
    cleanups.push(() => ch.close());
  }
  const onStorage = (e) => {
    if (e.key === AUTH_SIGNOUT_PING_KEY && e.newValue) {
      onRemoteSignOut();
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));
  return () => cleanups.forEach((fn) => fn());
}

const mockAuthImpl = {
  async getSessionAndRole() {
    const session = mockStore.getSession();
    if (session?.user && isCustomerSessionExpired()) {
      mockStore.setSession(null);
      clearCustomerLoginAt();
      return { user: null, role: null, expiredReason: 'max_age' };
    }
    return { user: session?.user || null, role: session?.role || null };
  },
  onAuthChange(callback) {
    authListeners.add(callback);
    return () => authListeners.delete(callback);
  },
  async sendOtp() {
    return { error: null };
  },
  async verifyOtp(phoneE164, token) {
    if (token !== '123456') {
      return { user: null, error: { message: 'Invalid otp token' } };
    }
    const userId = `mock-user-${phoneE164.replace(/\D/g, '')}`;
    const user = { id: userId, phone: phoneE164 };
    const session = { user, role: USER_ROLES.CUSTOMER };
    mockStore.setSession(session);
    recordCustomerLoginAt();
    notifyMockAuth(session);
    return { user, error: null };
  },
  async getCustomerProfile(userId) {
    return { data: mockStore.getProfiles()[userId] || null, error: null };
  },
  async upsertCustomerProfile(profile) {
    const profiles = mockStore.getProfiles();
    profiles[profile.id] = {
      ...profiles[profile.id],
      ...profile,
      created_at: profiles[profile.id]?.created_at || new Date().toISOString(),
    };
    mockStore.setProfiles(profiles);
    return { error: null };
  },
  async deleteOwnAccount(userId) {
    const profiles = mockStore.getProfiles();
    delete profiles[userId];
    mockStore.setProfiles(profiles);
    const saved = mockStore.getSavedMap();
    delete saved[userId];
    mockStore.setSavedMap(saved);
    mockStore.setSession(null);
    clearCustomerLoginAt();
    clearPendingAction();
    notifyMockAuth(null);
    broadcastPublicSignOut();
    return { error: null };
  },
  async signOut({ preservePending = false } = {}) {
    mockStore.setSession(null);
    clearCustomerLoginAt();
    if (!preservePending) clearPendingAction();
    notifyMockAuth(null);
    broadcastPublicSignOut();
  },
};

const realAuthImpl = {
  async getSessionAndRole() {
    if (!supabaseClient) return { user: null, role: null };
    const { data } = await supabaseClient.auth.getSession();
    const user = data?.session?.user || null;
    if (!user) return { user: null, role: null };

    if (isCustomerSessionExpired()) {
      await supabaseClient.auth.signOut();
      clearCustomerLoginAt();
      return { user: null, role: null, expiredReason: 'max_age' };
    }

    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    return {
      user,
      role: profile?.role === USER_ROLES.ADMIN ? USER_ROLES.ADMIN : USER_ROLES.CUSTOMER,
    };
  },
  onAuthChange(callback) {
    if (!supabaseClient) return () => {};
    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange(async (event, session) => {
      const user = session?.user || null;
      if (!user) {
        callback({ user: null, role: null, event });
        return;
      }
      if (isCustomerSessionExpired()) {
        await supabaseClient.auth.signOut();
        clearCustomerLoginAt();
        callback({ user: null, role: null, event: 'SESSION_MAX_AGE' });
        return;
      }
      const { data: profile } = await supabaseClient
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();
      callback({
        user,
        role: profile?.role === USER_ROLES.ADMIN ? USER_ROLES.ADMIN : USER_ROLES.CUSTOMER,
        event,
      });
    });
    return () => subscription.unsubscribe();
  },
  async sendOtp(phoneE164, captchaToken) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    if (!captchaToken) {
      return { error: { message: 'CAPTCHA token is required.' } };
    }
    const { error } = await supabaseClient.auth.signInWithOtp({
      phone: phoneE164,
      options: { captchaToken },
    });
    return { error };
  },
  async verifyOtp(phoneE164, token) {
    if (!supabaseClient) return { user: null, error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient.auth.verifyOtp({
      phone: phoneE164,
      token,
      type: 'sms',
    });
    if (!error && data?.user) {
      recordCustomerLoginAt();
    }
    return { user: data?.user || null, error };
  },
  async getCustomerProfile(userId) {
    if (!supabaseClient) return { data: null, error: null };
    return supabaseClient.from('customer_profiles').select('*').eq('id', userId).maybeSingle();
  },
  async upsertCustomerProfile(profile) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    return supabaseClient.from('customer_profiles').upsert(profile, { onConflict: 'id' });
  },
  async deleteOwnAccount() {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    const { error } = await supabaseClient.rpc('delete_own_account');
    if (!error) {
      await supabaseClient.auth.signOut();
      clearCustomerLoginAt();
      clearPendingAction();
      broadcastPublicSignOut();
    }
    return { error };
  },
  async signOut({ preservePending = false } = {}) {
    clearCustomerLoginAt();
    if (!preservePending) clearPendingAction();
    if (supabaseClient) await supabaseClient.auth.signOut();
    broadcastPublicSignOut();
  },
};

export const authService = import.meta.env.DEV && IS_MOCK_MODE ? mockAuthImpl : realAuthImpl;
