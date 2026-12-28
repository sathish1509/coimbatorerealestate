# DiOTP & Customer Password Auth Guide

## Overview
Customer authentication uses a **Welcome Gate**, **DiOTP SMS verification** (only at sign up and password reset), and **phone + password sign-in**. Admin authentication (email + password + Turnstile + TOTP MFA `aal2`) is completely separate and unchanged.

## Supabase Phone Provider Requirement (IMPORTANT)
**YES — Supabase's Phone Auth provider MUST stay ENABLED** so that `supabase.auth.signInWithPassword({ phone: '+91XXXXXXXXXX', password })` works.

To ensure Supabase **never sends SMS itself** (all OTP SMS goes through DiOTP Edge Functions):
1. Go to **Supabase Dashboard → Authentication → Sign In / Providers → Phone**.
2. Toggle **Enable Phone provider** **ON**.
3. Toggle **Confirm phone** **ON**.
4. **Leave SMS Provider unconfigured / empty** (do not add Twilio, MessageBird, Vonage, etc., and do not enable a Send SMS Hook).
5. Because sign-up (`complete-signup`) calls `auth.admin.createUser({ phone, password, phone_confirm: true })`, Supabase marks the phone verified without ever dispatching an SMS. Normal sign-in uses `signInWithPassword({ phone, password })` which never sends SMS.

---

## Flows

### 1. Sign Up
1. Customer enters Name, 10-digit Indian mobile, Buy/Sell, Consent, Turnstile → clicks **Send OTP**.
2. Client calls `POST /functions/v1/otp-send` (`purpose: "signup"`).
3. Customer enters 6-digit OTP → client calls `POST /functions/v1/otp-verify`.
   - Returns a one-time `completion_token` (valid 10 min, stored hashed). Does **not** create a session.
4. Customer sets Password + Confirm → client calls `POST /functions/v1/complete-signup`.
   - Creates `auth.users` row via Admin API (`phone_confirm: true`, password set), ensures `customer_profiles`, marks token `used`.
5. Client signs in with `supabase.auth.signInWithPassword({ phone: '+91XXXXXXXXXX', password })`, completes any pending action, and redirects to `/lands` (or `next`).

### 2. Sign In
- Customer enters 10-digit phone + password + Turnstile.
- Calls `supabase.auth.signInWithPassword({ phone: '+91XXXXXXXXXX', password, options: { captchaToken } })`.
- Always displays `"Phone number or password is incorrect."` on failure.
- Keeps `sl-public-auth` storage, 30-day session cap (`CUSTOMER_SESSION_MAX_DAYS`), tab sign-out sync, and role/phone-change guards.

### 3. Forgot Password
1. Phone + Turnstile → `POST /functions/v1/otp-send` (`purpose: "reset"`).
   - Identical response & padded timing whether or not the account exists (only sends SMS for existing non-admin customer accounts).
2. OTP entry → `POST /functions/v1/otp-verify`.
3. New password + Confirm → `POST /functions/v1/reset-password`.
   - Rejects admin accounts, updates password via Admin API, calls `admin.auth.admin.signOut(userId, 'global')`, marks token `used`.
4. Client signs in with the new password.

### 4. Change Password (Logged-in Profile)
- Inside `/account/profile`, requires **Current password**, re-authenticates via `signInWithPassword`, then calls `supabase.auth.updateUser({ password })`.

---

## Edge Functions (`verify_jwt = false`)
| Function | Path | Purpose |
|---|---|---|
| `otp-send` | `supabase/functions/otp-send/index.ts` | Verifies Turnstile, rate limits, suppresses existing/missing/admin accounts silently, calls DiOTP `/otp/send`, stores hashed request |
| `otp-verify` | `supabase/functions/otp-verify/index.ts` | Increments attempts before verify (max 5), calls DiOTP `/otp/verify`, returns one-time `completion_token` (10 min expiry) |
| `complete-signup` | `supabase/functions/complete-signup/index.ts` | Validates `completion_token` + `phone_hash` (constant-time) + password rules, creates confirmed user via Admin API, marks `used` |
| `reset-password` | `supabase/functions/reset-password/index.ts` | Validates `completion_token` + `phone_hash` (constant-time) + password rules, blocks admins, updates password & revokes sessions |

All 4 functions share:
- CORS restricted to `ALLOWED_ORIGINS`
- 16 KB body size limit
- Zero logging of codes, phone numbers, passwords, tokens, or API keys
- Constant-time hash comparisons
- `otp_requests` & `otp_daily_counters` locked with RLS enabled and **NO policies** for `anon` or `authenticated` (service role only)

---

## Secrets Checklist (Supabase Edge Function Secrets ONLY)
Set via `supabase secrets set KEY=value` or **Supabase Dashboard → Edge Functions → Secrets**.
**NEVER** put any of these into `client/.env`, `VITE_*` variables, Cloudflare Pages, or Git.

| Secret | Where to get it | Used by |
|---|---|---|
| `DIOTP_API_KEY` | DiOTP Dashboard (Diorbit Technologies) | `otp-send`, `otp-verify` |
| `DIOTP_BASE_URL` | `https://api-diotp.diorbit.com/v1` (or sandbox URL) | `otp-send`, `otp-verify` |
| `DIOTP_TEMPLATE` | Optional custom template ID from DiOTP | `otp-send` |
| `DIOTP_WEBHOOK_SECRET` | DiOTP Dashboard (only if adding a webhook) | Webhook handler |
| `OTP_PROVIDER` | `diotp` (live/sandbox) or `mock` (local testing, code `123456`) | `otp-send`, `otp-verify` |
| `OTP_DAILY_GLOBAL_CAP` | Numeric daily cap across all users (e.g. `200`) | `otp-send` |
| `OTP_HASH_PEPPER` | Random 32-byte hex string | All 4 functions |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile Dashboard | `otp-send` |
| `ALLOWED_ORIGINS` | Comma-separated public & admin origins | All 4 functions |
| `SUPABASE_SERVICE_ROLE_KEY` | Automatically injected by Supabase | All 4 functions |

---

## Rate Limits & Failure Modes
- **Per phone:** 1 request / 60s, max 5 requests / 24h
- **Per IP:** max 20 requests / hour
- **Global daily cap:** `OTP_DAILY_GLOBAL_CAP` (atomic RPC `increment_otp_daily_counter`)
- **Verify attempts:** max 5 per `request_id` (incremented before calling DiOTP)
- **Completion token:** single-use, 10-minute expiry, bound to `phone_hash`
- **Cleanup:** `public.cleanup_old_otp_requests()` removes rows older than 7 days (`otp_daily_counters` older than 30 days)

## How to Switch OTP Provider
1. Implement the `OtpProvider` interface (`send`, `verify`) in `supabase/functions/_shared/otpProvider.ts`.
2. Add the new branch in `getOtpProvider()`.
3. Set `OTP_PROVIDER=<new_provider>` and its API key in Supabase Edge Function secrets.
4. No client or UI changes are needed.
