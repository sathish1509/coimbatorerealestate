import { IS_MOCK_MODE, SUPABASE_ANON_KEY, SUPABASE_URL } from '@/shared/config/env';
import { USER_ROLES } from '@/shared/config/constants';
import { CUSTOMER_SESSION_MAX_DAYS, OTP_EXPIRY_SECONDS } from '@/shared/config/timing';
import { clearPendingAction } from '@/shared/lib/pendingAction';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { validatePassword } from '@/shared/lib/validators';
import { mockStore } from '@/shared/services/mockStore';

export const GENERIC_SIGNIN_ERROR = 'Phone number or password is incorrect.';
const CUSTOMER_LOGIN_AT_KEY = 'sl_customer_login_at_v1';
const AUTH_SYNC_CHANNEL = 'sl-public-auth-sync';
const AUTH_SIGNOUT_PING_KEY = 'sl_public_signout_ping_v1';
const MOCK_ACCOUNTS_KEY = 'sl_mock_pw_hashes_v1';

const authListeners = new Set();

function notifyMockAuth(session) {
  authListeners.forEach((cb) => cb(session));
}

async function hashMockPassword(phoneE164, password) {
  const data = new TextEncoder().encode(`mock:${phoneE164}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `len:${password.length}`;
}

function getMockAccounts() {
  try {
    return JSON.parse(localStorage.getItem(MOCK_ACCOUNTS_KEY) || '{}');
  } catch {
    return {};
  }
}

function setMockAccounts(map) {
  try {
    localStorage.setItem(MOCK_ACCOUNTS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

async function callAuthFunction(fnName, body) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return { data: null, error: { message: 'Supabase not configured.', status: 500 } };
  }
  try {
    const res = await fetch(`${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        data: null,
        error: { message: json?.error || 'Request failed. Please try again.', status: res.status },
      };
    }
    return { data: json, error: null };
  } catch {
    return {
      data: null,
      error: { message: 'Network error. Please check your internet connection and try again.', status: 0 },
    };
  }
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

// In-memory mock OTP request map for Demo Mode (never persists codes/tokens)
const mockOtpState = new Map();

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
  async sendOtp(phoneE164, _captchaToken, purpose = 'signup') {
    const requestId = `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    mockOtpState.set(requestId, {
      phoneE164,
      purpose,
      attempts: 0,
      status: 'sent',
      expiresAt: Date.now() + OTP_EXPIRY_SECONDS * 1000,
    });
    return { requestId, expiresIn: OTP_EXPIRY_SECONDS, error: null };
  },
  async verifyOtp(requestId, code) {
    const row = mockOtpState.get(requestId);
    if (!row || row.status !== 'sent') {
      return { completionToken: null, expiresIn: 0, error: { message: 'Invalid verification code.' } };
    }
    if (row.expiresAt <= Date.now()) {
      row.status = 'expired';
      return { completionToken: null, expiresIn: 0, error: { message: 'This verification code has expired.' } };
    }
    if (row.attempts >= 5) {
      row.status = 'blocked';
      return { completionToken: null, expiresIn: 0, error: { message: 'Too many wrong attempts.' } };
    }
    row.attempts += 1;
    if (String(code).trim() !== '123456') {
      return { completionToken: null, expiresIn: 0, error: { message: 'Invalid verification code.' } };
    }
    const completionToken = `mock_tok_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    row.status = 'verified';
    row.completionToken = completionToken;
    row.completionExpiresAt = Date.now() + 10 * 60 * 1000;
    return { completionToken, expiresIn: 600, error: null };
  },
  async completeSignup({ phoneE164, password, name, purpose }) {
    const pwCheck = validatePassword(password);
    if (!pwCheck.ok) return { user: null, error: { message: pwCheck.error } };
    const accounts = getMockAccounts();
    if (accounts[phoneE164]) {
      return { user: null, error: { message: 'An account already exists for this phone number. Please log in instead.' } };
    }
    accounts[phoneE164] = await hashMockPassword(phoneE164, password);
    setMockAccounts(accounts);
    const userId = `mock-user-${phoneE164.replace(/\D/g, '')}`;
    const profiles = mockStore.getProfiles();
    profiles[userId] = {
      id: userId,
      name: name || '',
      phone: phoneE164,
      phone_verified: false,
      purpose: purpose === 'sell' ? 'sell' : 'buy',
      created_at: profiles[userId]?.created_at || new Date().toISOString(),
    };
    mockStore.setProfiles(profiles);
    return { user: { id: userId, phone: phoneE164 }, error: null };
  },
  async resetPassword({ completionToken, phoneE164, newPassword }) {
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.ok) return { error: { message: pwCheck.error } };
    const entry = Array.from(mockOtpState.values()).find(
      (r) => r.completionToken === completionToken && r.purpose === 'reset' && r.status === 'verified'
    );
    if (!entry || entry.phoneE164 !== phoneE164 || entry.completionExpiresAt <= Date.now()) {
      return { error: { message: 'Invalid or expired verification session.' } };
    }
    entry.status = 'used';
    const accounts = getMockAccounts();
    accounts[phoneE164] = await hashMockPassword(phoneE164, newPassword);
    setMockAccounts(accounts);
    return { error: null };
  },
  async signInWithPassword(phoneE164, password) {
    const accounts = getMockAccounts();
    const expected = accounts[phoneE164];
    const actual = await hashMockPassword(phoneE164, password);
    if (!expected || expected !== actual) {
      return { user: null, error: { message: GENERIC_SIGNIN_ERROR } };
    }
    const userId = `mock-user-${phoneE164.replace(/\D/g, '')}`;
    const user = { id: userId, phone: phoneE164 };
    const session = { user, role: USER_ROLES.CUSTOMER };
    mockStore.setSession(session);
    recordCustomerLoginAt();
    notifyMockAuth(session);
    return { user, error: null };
  },
  async changePassword(currentPassword, newPassword) {
    const session = mockStore.getSession();
    const phoneE164 = session?.user?.phone;
    if (!phoneE164) return { error: { message: 'Please sign in again.' } };
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.ok) return { error: { message: pwCheck.error } };
    const accounts = getMockAccounts();
    const actual = await hashMockPassword(phoneE164, currentPassword);
    if (!accounts[phoneE164] || accounts[phoneE164] !== actual) {
      return { error: { message: 'Current password is incorrect.' } };
    }
    accounts[phoneE164] = await hashMockPassword(phoneE164, newPassword);
    setMockAccounts(accounts);
    return { error: null };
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
      if (event === 'SIGNED_IN') {
        recordCustomerLoginAt();
      } else if (isCustomerSessionExpired()) {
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
  async sendOtp(phoneE164, captchaToken, purpose = 'signup') {
    if (!captchaToken) {
      return { requestId: null, expiresIn: 0, error: { message: 'CAPTCHA token is required.' } };
    }
    const { data, error } = await callAuthFunction('otp-send', {
      phone: phoneE164,
      purpose,
      turnstile_token: captchaToken,
    });
    if (error || !data?.request_id) {
      return { requestId: null, expiresIn: 0, error: error || { message: 'Unable to send OTP.' } };
    }
    return {
      requestId: data.request_id,
      expiresIn: data.expires_in || OTP_EXPIRY_SECONDS,
      error: null,
    };
  },
  async verifyOtp(requestId, code) {
    const { data, error } = await callAuthFunction('otp-verify', {
      request_id: requestId,
      code,
    });
    if (error || !data?.completion_token) {
      return { completionToken: null, expiresIn: 0, error: error || { message: 'Invalid verification code.' } };
    }
    return {
      completionToken: data.completion_token,
      expiresIn: data.expires_in || 600,
      error: null,
    };
  },
  async completeSignup({ phoneE164, password, name, purpose, turnstileToken }) {
    if (!turnstileToken) {
      return { user: null, error: { message: 'Please confirm you are not a robot and try again.' } };
    }
    const { data, error } = await callAuthFunction('complete-signup', {
      phone: phoneE164,
      password,
      name,
      purpose,
      turnstile_token: turnstileToken,
    });
    if (error || !data?.ok) {
      return { user: null, error: error || { message: 'Unable to complete signup.' } };
    }
    return { user: { id: data.user_id, phone: phoneE164 }, error: null };
  },
  async resetPassword({ completionToken, phoneE164, newPassword }) {
    const { data, error } = await callAuthFunction('reset-password', {
      completion_token: completionToken,
      phone: phoneE164,
      new_password: newPassword,
    });
    if (error || !data?.ok) {
      return { error: error || { message: 'Unable to reset password.' } };
    }
    return { error: null };
  },
  async signInWithPassword(phoneE164, password, captchaToken) {
    if (!supabaseClient) return { user: null, error: { message: 'Supabase not configured.' } };
    recordCustomerLoginAt();
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      phone: phoneE164,
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    if (error || !data?.user) {
      clearCustomerLoginAt();
      return { user: null, error: { message: GENERIC_SIGNIN_ERROR } };
    }
    recordCustomerLoginAt();
    return { user: data.user, error: null };
  },
  async changePassword(currentPassword, newPassword) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.ok) return { error: { message: pwCheck.error } };
    const { data: sessionData } = await supabaseClient.auth.getSession();
    const phone = sessionData?.session?.user?.phone;
    if (!phone) return { error: { message: 'Please sign in again.' } };

    // Verify current password before updating
    const { error: checkErr } = await supabaseClient.auth.signInWithPassword({
      phone,
      password: currentPassword,
    });
    if (checkErr) {
      return { error: { message: 'Current password is incorrect.' } };
    }

    const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
    if (error) {
      return { error: { message: 'Could not update password. Please try again.' } };
    }
    return { error: null };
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
