# Phone OTP Authentication & JWT Architecture

This document summarizes the detected authentication architecture and the production hardening added without modifying existing UI design or application structure.

## Detected Architecture

- **Frontend:** React 18 + Vite 6 + Tailwind CSS v4 + React Router v7 (`client/`)
  - Public/User app: `client/src/apps/public/`
  - Admin app: `client/src/apps/admin/` (with TOTP MFA / `aal2` enforcement)
- **Backend / Database / Auth:** **Supabase** (Auth + Postgres + RLS + Storage + SQL RPCs + Edge Functions). No separate Express/FastAPI server exists.
- **CLI / Verification Tooling:** Node.js scripts in `tools/`.

## Auth Flow (OTP → Supabase JWT)

1. User enters a 10-digit Indian mobile number (`+91` normalized to E.164).
2. Cloudflare Turnstile widget (`TurnstileWidget.jsx`) issues a single-use `captchaToken`.
3. `authService.sendOtp(phoneE164, captchaToken)` requires a non-empty `captchaToken` and calls `supabaseClient.auth.signInWithOtp({ phone, options: { captchaToken } })`.
4. Supabase verifies the Turnstile token server-side and dispatches a 6-digit OTP via the configured SMS provider (or Send SMS Hook).
5. `OtpVerificationStep.jsx` enforces 6-digit input (with paste sanitization), 60s resend cooldown, 5 wrong-attempt lockout, and single-use Turnstile reset on resend.
6. `authService.verifyOtp(phoneE164, token)` calls `supabaseClient.auth.verifyOtp({ phone, token, type: 'sms' })`. Supabase issues genuine signed JWT access & refresh tokens with automatic persistence and refresh (`autoRefreshToken: true`, `persistSession: true`).
7. Database trigger `handle_new_user()` creates/updates `public.profiles` and `public.customer_profiles` with `phone_verified` synced from `auth.users.phone_confirmed_at`.
8. Protected routes (`ProtectedRoute.jsx`) and Supabase RLS policies enforce authentication and user ownership. Admin routes additionally require MFA `aal2` (`016_admin_mfa_aal2.sql`).

## Database Migration

- `supabase/migrations/017_phone_verified_and_updated_at.sql`
  - Adds `phone_verified boolean not null default false` and `updated_at timestamptz not null default now()` to `public.customer_profiles`.
  - Backfills `phone_verified` from `auth.users.phone_confirmed_at`.
  - Updates `handle_new_user()` and `sync_customer_profile_phone()` so non-admin users cannot modify `phone` or `phone_verified` directly.
  - Adds index `idx_customer_profiles_phone_verified`.

Apply migrations using your existing tool:

```sh
npm run migrate
```

## Supabase Edge Functions (JWT & Turnstile)

- `supabase/functions/_shared/cors.ts` — configurable `ALLOWED_ORIGINS` CORS headers.
- `supabase/functions/_shared/auth.ts` — `requireAuth(req)` extracts the Bearer JWT and validates it via `supabase.auth.getUser(token)`. Returns HTTP `401` for missing, invalid, or expired tokens.
- `supabase/functions/_shared/turnstile.ts` — `verifyTurnstileToken(token, remoteIp)` calls Cloudflare's Siteverify API using `TURNSTILE_SECRET_KEY`.
- `supabase/functions/verify-turnstile/index.ts` — POST endpoint for server-side CAPTCHA verification.
- `supabase/functions/auth-me/index.ts` — GET endpoint protected by `requireAuth(req)` returning user identity and `customer_profiles` row.

Set secrets and deploy with Supabase CLI:

```sh
supabase secrets set --env-file supabase/functions/.env
supabase functions deploy verify-turnstile
supabase functions deploy auth-me
```

## Required Dashboard Configuration

1. **Supabase Auth → Providers → Phone:**
   - Enable Phone provider and confirmations.
   - Set OTP expiry to `300` seconds (5 minutes) and OTP length to `6`.
   - Configure SMS provider (Twilio, MessageBird, Textlocal, Vonage) **or** a **Send SMS Auth Hook** for Indian providers (MSG91 / 2Factor).
   - **Indian DLT Compliance:** Register your Sender ID (Header) and OTP message template on your telecom DLT portal before sending production SMS in India.
   - For local/staging testing without sending real SMS, use Supabase test phone numbers (`supabase/config.toml` `[auth.sms.test_otp]`).
2. **Supabase Auth → Bot and Abuse Protection (CAPTCHA):**
   - Enable **Cloudflare Turnstile** and paste your Turnstile **Secret Key**.
3. **Cloudflare Turnstile:**
   - Add your production domains (`your-site.pages.dev`, custom domain).
   - Put the **Site Key** in `client/.env` as `VITE_TURNSTILE_SITE_KEY`.
   - Put the **Secret Key** only in Supabase Dashboard and Edge Function secrets (`TURNSTILE_SECRET_KEY`).

## Environment Variables

- **Frontend (`client/.env.example`):**
  - `VITE_APP_MODE` (`mock` for local dev, `live` for production)
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY` (kept as-is for compatibility with existing Vite & `tools/check-env.js` configs)
  - `VITE_TURNSTILE_SITE_KEY`
  - `VITE_SITE_URL`, `VITE_ADMIN_URL`, `VITE_PUBLIC_SITE_URL`
- **Edge Functions (`supabase/functions/.env.example`):**
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `TURNSTILE_SECRET_KEY`, `ALLOWED_ORIGINS`, `SMS_PROVIDER`, `SMS_PROVIDER_API_KEY`
- **CLI / Scripts (`tools/.env.example`):**
  - `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`

Never expose `SUPABASE_SERVICE_ROLE_KEY` or `TURNSTILE_SECRET_KEY` in `client/` or any `VITE_` variable.

## Run & Verification Commands

```sh
npm run dev:public      # Start public user app (port 5173)
npm run dev:admin       # Start admin app (port 5174)
npm run test:session    # Session, OTP cooldown, lockout & storage isolation tests
npm run test:timing     # Verify no hardcoded timing literals
npm run check-env       # Check client & tools env completeness
```
