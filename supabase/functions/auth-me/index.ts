// Protected endpoint returning the authenticated user's Supabase identity and profile.
// Validates the Bearer JWT via requireAuth(); rejects missing/invalid/expired tokens with HTTP 401.
import { getCorsHeaders } from '../_shared/cors.ts';
import { requireAuth } from '../_shared/auth.ts';

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed.' }), {
      status: 405,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const auth = await requireAuth(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const { data: customerProfile } = await auth.supabase
    .from('customer_profiles')
    .select('id, name, phone, phone_verified, email, purpose, created_at, updated_at')
    .eq('id', auth.user.id)
    .maybeSingle();

  return new Response(
    JSON.stringify({
      user: {
        id: auth.user.id,
        phone: auth.user.phone || null,
        phone_verified: Boolean(auth.user.phone_confirmed_at),
        role: auth.role,
      },
      profile: customerProfile || null,
    }),
    {
      status: 200,
      headers: { ...cors, 'Content-Type': 'application/json' },
    }
  );
});
