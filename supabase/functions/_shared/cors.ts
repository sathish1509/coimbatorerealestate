// Shared CORS headers for Supabase Edge Functions.
// Configure ALLOWED_ORIGINS as a comma-separated list in Edge Function secrets.

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowedRaw = Deno.env.get('ALLOWED_ORIGINS') || '';
  const allowed = allowedRaw
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    allowed.length === 0 ? '*' : allowed.includes(origin) ? origin : allowed[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin',
  };
}
