// Service-role Supabase client helper for pre-login OTP Edge Functions.
// NEVER expose SUPABASE_SERVICE_ROLE_KEY to clients or log it.
import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!url || !serviceKey) {
    throw new Error('Server configuration incomplete.');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function digitsOnly(val: string | undefined | null): string {
  return String(val || '').replace(/\D/g, '');
}

/**
 * Looks up an existing auth user matching the 10-digit Indian phone number (or +91 / 91 variants).
 * Checks customer_profiles first for speed, then falls back to scanning auth.users pages if needed.
 */
export async function findAuthUserByIndianPhone(
  admin: SupabaseClient,
  e164: string
): Promise<User | null> {
  const targetDigits = digitsOnly(e164); // e.g. 919842200000

  // Fast path via customer_profiles (normalized +91XXXXXXXXXX)
  const { data: profile } = await admin
    .from('customer_profiles')
    .select('id')
    .eq('phone', e164)
    .maybeSingle();

  if (profile?.id) {
    const { data: userRes } = await admin.auth.admin.getUserById(profile.id);
    if (userRes?.user) return userRes.user;
  }

  // Fallback: paginate auth.users (handles cases where customer_profiles row is missing)
  let page = 1;
  const perPage = 200;
  while (page <= 25) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error || !data?.users?.length) break;
    const match = data.users.find((u) => {
      const uDigits = digitsOnly(u.phone);
      return uDigits === targetDigits || (uDigits.length === 10 && `91${uDigits}` === targetDigits);
    });
    if (match) return match;
    if (data.users.length < perPage) break;
    page += 1;
  }

  return null;
}

export async function isAdminAccount(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await admin
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();
  return data?.role === 'admin';
}
