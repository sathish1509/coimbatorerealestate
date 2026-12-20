import { IS_MOCK_MODE } from '@/shared/config/env';
import { USER_ROLES } from '@/shared/config/constants';
import { ADMIN_SESSION_MAX_HOURS } from '@/shared/config/timing';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { adminMockStore } from '@/apps/admin/services/adminMockStore';

const GENERIC_LOGIN_ERROR = 'Invalid email or password.';
const ADMIN_LOGIN_AT_KEY = 'sl_admin_login_at_v1';
const ADMIN_AUTH_SYNC_CHANNEL = 'sl-admin-auth-sync';
const ADMIN_SIGNOUT_PING_KEY = 'sl_admin_signout_ping_v1';
const authListeners = new Set();

export function broadcastAdminSignOut() {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(ADMIN_AUTH_SYNC_CHANNEL);
      ch.postMessage({ type: 'SIGN_OUT', at: Date.now() });
      ch.close();
    }
    localStorage.setItem(ADMIN_SIGNOUT_PING_KEY, String(Date.now()));
  } catch {
    // ignore broadcast errors
  }
}

export function subscribeAdminAuthSync(onRemoteSignOut) {
  const cleanups = [];
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(ADMIN_AUTH_SYNC_CHANNEL);
    ch.onmessage = (e) => {
      if (e?.data?.type === 'SIGN_OUT') onRemoteSignOut();
    };
    cleanups.push(() => ch.close());
  }
  const onStorage = (e) => {
    if (e.key === ADMIN_SIGNOUT_PING_KEY && e.newValue) {
      onRemoteSignOut();
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));
  return () => cleanups.forEach((fn) => fn());
}

export function recordAdminLoginAt(ts = Date.now()) {
  try {
    sessionStorage.setItem(ADMIN_LOGIN_AT_KEY, String(ts));
  } catch {
    // ignore storage errors
  }
}

export function getAdminLoginAt() {
  try {
    const raw = sessionStorage.getItem(ADMIN_LOGIN_AT_KEY);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function clearAdminLoginAt() {
  try {
    sessionStorage.removeItem(ADMIN_LOGIN_AT_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isAdminSessionExpired(now = Date.now()) {
  const loginAt = getAdminLoginAt();
  if (!loginAt) return false;
  return now - loginAt > ADMIN_SESSION_MAX_HOURS * 60 * 60 * 1000;
}

function notifyMockAuth(session) {
  authListeners.forEach((cb) => cb(session));
}

const mockAuthImpl = {
  async getSessionAndRole() {
    const session = adminMockStore.getSession();
    if (session?.user && isAdminSessionExpired()) {
      adminMockStore.setSession(null);
      clearAdminLoginAt();
      return { user: null, role: null, expiredReason: 'max_age' };
    }
    return { user: session?.user || null, role: session?.role || null };
  },
  onAuthChange(callback) {
    authListeners.add(callback);
    return () => authListeners.delete(callback);
  },
  async adminSignIn(email, password) {
    // DUMMY: Mock admin credentials for Demo Mode only
    if (email.trim().toLowerCase() === 'admin@example.com' && password === 'admin123') {
      const session = {
        user: { id: 'mock-admin-1', email: 'admin@example.com' },
        role: USER_ROLES.ADMIN,
      };
      adminMockStore.setSession(session);
      recordAdminLoginAt();
      const mfa = adminMockStore.getMfaState();
      if (mfa.enabled) {
        adminMockStore.setMfaState({ ...mfa, verified: false });
      }
      notifyMockAuth(session);
      return { user: session.user, error: null };
    }
    return { user: null, error: { message: GENERIC_LOGIN_ERROR } };
  },
  async signOut() {
    adminMockStore.setSession(null);
    clearAdminLoginAt();
    const mfa = adminMockStore.getMfaState();
    if (mfa.enabled) {
      adminMockStore.setMfaState({ ...mfa, verified: false });
    }
    notifyMockAuth(null);
    broadcastAdminSignOut();
  },
  async getMfaStatus() {
    const mfa = adminMockStore.getMfaState();
    return {
      currentLevel: mfa.enabled && !mfa.verified ? 'aal1' : 'aal2',
      nextLevel: mfa.enabled ? 'aal2' : 'aal1',
      factors: mfa.enabled
        ? [{ id: mfa.factorId || 'mock-totp-1', factor_type: 'totp', status: 'verified', friendly_name: 'Demo TOTP' }]
        : [],
      error: null,
    };
  },
  async enrollTotp() {
    return {
      id: 'mock-totp-1',
      totp: {
        qr_code: '',
        secret: 'JBSWY3DPEHPK3PXP',
        uri: 'otpauth://totp/CoimbatoreAdmin:admin@example.com?secret=JBSWY3DPEHPK3PXP&issuer=CoimbatoreAdmin',
      },
      error: null,
    };
  },
  async verifyTotpEnrollment(factorId, code) {
    if (!/^\d{6}$/.test(String(code || '').trim())) {
      return { error: { message: 'Enter a valid 6-digit code.' } };
    }
    adminMockStore.setMfaState({ enabled: true, factorId, verified: true });
    return { error: null };
  },
  async verifyTotpChallenge(_factorId, code) {
    if (!/^\d{6}$/.test(String(code || '').trim())) {
      return { error: { message: 'Invalid verification code.' } };
    }
    const mfa = adminMockStore.getMfaState();
    adminMockStore.setMfaState({ ...mfa, verified: true });
    return { error: null };
  },
  async unenrollTotp() {
    adminMockStore.setMfaState({ enabled: false, factorId: null, verified: false });
    return { error: null };
  },
};

const realAuthImpl = {
  async getSessionAndRole() {
    if (!supabaseClient) return { user: null, role: null };
    const { data } = await supabaseClient.auth.getSession();
    const user = data?.session?.user || null;
    if (!user) return { user: null, role: null };

    if (isAdminSessionExpired()) {
      await supabaseClient.auth.signOut();
      clearAdminLoginAt();
      return { user: null, role: null, expiredReason: 'max_age' };
    }

    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.role !== USER_ROLES.ADMIN) {
      await supabaseClient.auth.signOut();
      return { user: null, role: null };
    }

    return { user, role: USER_ROLES.ADMIN };
  },
  onAuthChange(callback) {
    if (!supabaseClient) return () => {};
    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange(async (_event, session) => {
      const user = session?.user || null;
      if (!user) {
        callback({ user: null, role: null });
        return;
      }
      const { data: profile } = await supabaseClient
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.role !== USER_ROLES.ADMIN) {
        await supabaseClient.auth.signOut();
        callback({ user: null, role: null });
        return;
      }

      callback({ user, role: USER_ROLES.ADMIN });
    });
    return () => subscription.unsubscribe();
  },
  async adminSignIn(email, password, captchaToken) {
    if (!supabaseClient) return { user: null, error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    if (error || !data.user) {
      return { user: null, error: { message: GENERIC_LOGIN_ERROR } };
    }
    const { data: profile, error: profileErr } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileErr || profile?.role !== USER_ROLES.ADMIN) {
      await supabaseClient.auth.signOut();
      return { user: null, error: { message: GENERIC_LOGIN_ERROR } };
    }
    recordAdminLoginAt();
    return { user: data.user, error: null };
  },
  async signOut() {
    clearAdminLoginAt();
    if (supabaseClient) await supabaseClient.auth.signOut();
    broadcastAdminSignOut();
  },
  async getMfaStatus() {
    if (!supabaseClient) {
      return { currentLevel: 'aal1', nextLevel: 'aal1', factors: [], error: { message: 'Supabase not configured.' } };
    }
    const [{ data: aalData, error: aalErr }, { data: factorsData, error: factorsErr }] = await Promise.all([
      supabaseClient.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabaseClient.auth.mfa.listFactors(),
    ]);
    return {
      currentLevel: aalData?.currentLevel || 'aal1',
      nextLevel: aalData?.nextLevel || 'aal1',
      factors: factorsData?.all || factorsData?.totp || [],
      error: aalErr || factorsErr || null,
    };
  },
  async enrollTotp() {
    if (!supabaseClient) return { id: null, totp: null, error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Admin Authenticator',
    });
    return { id: data?.id || null, totp: data?.totp || null, error };
  },
  async verifyTotpEnrollment(factorId, code) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    const { data: chal, error: chalErr } = await supabaseClient.auth.mfa.challenge({ factorId });
    if (chalErr) return { error: chalErr };
    const { error } = await supabaseClient.auth.mfa.verify({
      factorId,
      challengeId: chal.id,
      code: String(code || '').trim(),
    });
    return { error };
  },
  async verifyTotpChallenge(factorId, code) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    const { data: chal, error: chalErr } = await supabaseClient.auth.mfa.challenge({ factorId });
    if (chalErr) return { error: chalErr };
    const { error } = await supabaseClient.auth.mfa.verify({
      factorId,
      challengeId: chal.id,
      code: String(code || '').trim(),
    });
    return { error };
  },
  async unenrollTotp(factorId) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    const { error } = await supabaseClient.auth.mfa.unenroll({ factorId });
    return { error };
  },
};

export const adminAuthService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockAuthImpl : realAuthImpl;

