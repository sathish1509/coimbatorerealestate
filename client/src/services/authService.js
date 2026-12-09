import { IS_MOCK_MODE } from '@/config/env';
import { USER_ROLES } from '@/config/constants';
import { supabaseClient } from '@/lib/supabaseClient';
import { mockStore } from '@/services/mockStore';

const authListeners = new Set();

function notifyMockAuth(session) {
  authListeners.forEach((cb) => cb(session));
}

const mockAuthImpl = {
  async getSessionAndRole() {
    const session = mockStore.getSession();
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
    notifyMockAuth(null);
    return { error: null };
  },
  async adminSignIn(email, password) {
    // DUMMY: Mock admin credentials for Demo Mode only
    if (email.trim().toLowerCase() === 'admin@example.com' && password === 'admin123') {
      const session = {
        user: { id: 'mock-admin-1', email: 'admin@example.com' },
        role: USER_ROLES.ADMIN,
      };
      mockStore.setSession(session);
      notifyMockAuth(session);
      return { user: session.user, error: null };
    }
    return { user: null, error: { message: 'Invalid admin credentials.' } };
  },
  async signOut() {
    mockStore.setSession(null);
    notifyMockAuth(null);
  },
};

const realAuthImpl = {
  async getSessionAndRole() {
    if (!supabaseClient) return { user: null, role: null };
    const { data } = await supabaseClient.auth.getSession();
    const user = data?.session?.user || null;
    if (!user) return { user: null, role: null };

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
      callback({
        user,
        role: profile?.role === USER_ROLES.ADMIN ? USER_ROLES.ADMIN : USER_ROLES.CUSTOMER,
      });
    });
    return () => subscription.unsubscribe();
  },
  async sendOtp(phoneE164, captchaToken) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    const { error } = await supabaseClient.auth.signInWithOtp({
      phone: phoneE164,
      options: captchaToken ? { captchaToken } : undefined,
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
    if (!error) await supabaseClient.auth.signOut();
    return { error };
  },
  async adminSignIn(email, password) {
    if (!supabaseClient) return { user: null, error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return { user: null, error: error || { message: 'Sign in failed.' } };
    }
    const { data: profile, error: profileErr } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileErr || profile?.role !== USER_ROLES.ADMIN) {
      await supabaseClient.auth.signOut();
      return { user: null, error: { message: 'Access denied. Admin role required.' } };
    }
    return { user: data.user, error: null };
  },
  async signOut() {
    if (supabaseClient) await supabaseClient.auth.signOut();
  },
};

export const authService = import.meta.env.DEV && IS_MOCK_MODE ? mockAuthImpl : realAuthImpl;
