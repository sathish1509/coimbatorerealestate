// Server-side Cloudflare Turnstile verification endpoint.
// Rejects missing, invalid, expired, or reused CAPTCHA tokens with HTTP 400.
import { getCorsHeaders } from '../_shared/cors.ts';
import { verifyTurnstileToken } from '../_shared/turnstile.ts';

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed.' }), {
      status: 405,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  let token = '';
  try {
    const body = await req.json();
    token = String(body?.token || '').trim();
  } catch {
    return new Response(JSON.stringify({ success: false, error: 'Invalid JSON body.' }), {
      status: 400,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const remoteIp =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    null;

  const result = await verifyTurnstileToken(token, remoteIp);
  return new Response(JSON.stringify(result), {
    status: result.success ? 200 : 400,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
});
