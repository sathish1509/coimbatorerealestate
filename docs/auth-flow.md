# Authentication & Welcome Gate Flow

## Welcome Gate (Public App)
- Controlled by `REQUIRE_LOGIN_FOR_SITE` in `client/src/shared/config/constants.js` (default: `true`).
- When `true`:
  - `/` renders the **Welcome screen** with **Sign up**, **Log in**, **Call**, **WhatsApp**, **Contact**, and **Privacy policy**.
  - Logged-in customers visiting `/` are redirected to `/lands`.
  - **Open without login:** `/`, `/login`, `/signup`, `/forgot-password`, `/contact`, `/privacy`.
  - **Require login (redirect to `/login?next=...`):** `/lands`, `/lands/:slug`, `/about`, `/sell`, `/account`, `/account/saved`, `/account/profile`.
  - Server-side enforced by migration `018_revoke_anon_land_access.sql` (`anon` has NO `SELECT` on `property_cards`, `properties`, or `property_images`; `business_settings` remains public for Call/WhatsApp).
- When `false`, the previous open-browsing storefront is restored.

## Customer Auth (DiOTP OTP + Password — Public App Only)
- **Sign up (`/signup`)**: Name → 10-digit Indian phone → Buy/Sell → Privacy consent → Turnstile → `Send OTP` (`otp-send`) → 6-digit OTP (`otp-verify`, returns one-time 10-min `completion_token`) → Set password (`complete-signup`, min 8 chars, rejects common passwords) → automatic `signInWithPassword` → pending action or `/lands`.
- **Log in (`/login`)**: 10-digit phone (`+91XXXXXXXXXX`) + password + Turnstile → `supabase.auth.signInWithPassword`. Always shows `"Phone number or password is incorrect."` on failure.
- **Forgot password (`/forgot-password`)**: Phone + Turnstile → `otp-send` (`purpose: reset`, identical response & timing whether account exists) → `otp-verify` → new password (`reset-password`, blocks admins, signs out other sessions) → sign in.
- **Change password (`/account/profile`)**: Requires current password, validates new password, updates via Supabase Auth.
- Uses Supabase `storageKey: 'sl-public-auth'`, 30-day session cap, tab sign-out sync, and `pendingAction` redirect.
- Full DiOTP setup, secrets checklist, rate limits, and Supabase Phone provider instructions are in [OTP_DIOTP.md](file:///f:/coimbatore-realestate/docs/OTP_DIOTP.md).

## Admin Auth (Admin App Only — Unchanged)
- Separate origin (`VITE_ADMIN_URL`) with login at `/login` (email + password + Cloudflare Turnstile) and Supabase `storageKey: 'sl-admin-auth'`.
- Immediately checks `profiles.role === 'admin'`; non-admins are signed out with generic `"Invalid email or password."`.
- **TOTP MFA (`aal2`)** enforced in both `AdminRoute` and `public.is_admin()`.
- Idle timeout: 30 minutes; max session: 12 hours.
