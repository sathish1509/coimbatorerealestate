// Reusable Supabase JWT verification helper for Edge Functions.
// Validates the Bearer token using Supabase's official Auth API (never manual/insecure JWT decoding).
import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export type AuthResult =
  | { ok: true; user: User; role: 'admin' | 'customer'; supabase: SupabaseClient; token: string }
  | { ok: false; status: number; error: string };

export async function requireAuth(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get('authorization') || req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Missing or invalid Authorization Bearer token.' };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return { ok: false, status: 401, error: 'Empty Bearer token.' };
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: false, status: 500, error: 'Server auth configuration is incomplete.' };
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Verifies signature, expiry, issuer, and active user record via Supabase Auth.
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return { ok: false, status: 401, error: 'Invalid or expired access token.' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();

  const role = profile?.role === 'admin' ? 'admin' : 'customer';

  return { ok: true, user: data.user, role, supabase, token };
}
