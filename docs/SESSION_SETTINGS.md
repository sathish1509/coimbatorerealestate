# Server-Side Session & Auth Dashboard Settings

All frontend timing rules live in [client/src/shared/config/timing.js](file:///f:/coimbatore-realestate/client/src/shared/config/timing.js). The server-side settings below must match those rules in your **Supabase** and **Cloudflare** dashboards.

> [!NOTE]
> Dashboard menu paths below are marked **"I haven't verified this menu name"** because UI labels in Supabase and Cloudflare change periodically.

---

## 1. Supabase Authentication Settings

| Setting | Recommended Value | Where in Dashboard | Notes |
|---|---|---|---|
| **Phone OTP Expiry** | `300` seconds (5 minutes) | Authentication → Providers → Phone *(I haven't verified this menu name)* | Matches `OTP_EXPIRY_SECONDS = 300` |
| **Phone OTP Length** | `6` digits | Authentication → Providers → Phone *(I haven't verified this menu name)* | UI expects 6 numeric digits |
| **SMS / OTP Rate Limit** | `1` OTP per `60` seconds per number | Authentication → Rate Limits *(I haven't verified this menu name)* | Matches `OTP_RESEND_SECONDS = 60` |
| **CAPTCHA Provider** | Cloudflare Turnstile (set **Secret Key**) | Authentication → Attack Protection *(I haven't verified this menu name)* | Single-use tokens (`TURNSTILE_TOKEN_SINGLE_USE = true`) |
| **Site URL** | `https://coimbatorerealestate.live` | Authentication → URL Configuration *(I haven't verified this menu name)* | Public site origin |
| **Redirect URLs** | `https://coimbatorerealestate.live/**`, `https://admin.coimbatorerealestate.live/**` | Authentication → URL Configuration *(I haven't verified this menu name)* | Both origins required |
| **JWT Expiry** | `3600` seconds (1 hour, default) | Project Settings → API / Authentication → Sessions *(I haven't verified this menu name)* | Refresh tokens renew automatically while active |
| **Session Time-box (Plan-dependent)** | `12` hours (for admin; or handle via app cap) | Authentication → Sessions *(I haven't verified this menu name)* | Enforced in client admin app via `ADMIN_SESSION_MAX_HOURS = 12`; Supabase plan-level time-box applies globally to all users if enabled |
| **Inactivity Timeout (Plan-dependent)** | Leave disabled globally (customers stay signed in) | Authentication → Sessions *(I haven't verified this menu name)* | Customers have `CUSTOMER_IDLE_LOGOUT_MINUTES = null`; admin has `ADMIN_IDLE_TIMEOUT_MINUTES = 30` in app |
| **MFA (TOTP)** | Enabled | Authentication → Multi-Factor *(I haven't verified this menu name)* | Admin enrols TOTP in Settings; `AdminRoute` enforces `aal2` |

---

## 2. Cloudflare Zero Trust / Access (Admin Site)

| Setting | Recommended Value | Where in Dashboard | Notes |
|---|---|---|---|
| **Protected Hostnames** | `admin.coimbatorerealestate.live` **AND** `coimbatore-realestate-admin.pages.dev` | Zero Trust → Access → Applications *(I haven't verified this menu name)* | Both custom domain and `.pages.dev` must be covered |
| **Policy / Allow-list** | Owner's email address(es) only | Zero Trust → Access → Applications → Policies *(I haven't verified this menu name)* | Blocks all non-owner traffic before the app loads |
| **Login Method** | One-time PIN (email) | Zero Trust → Settings → Authentication *(I haven't verified this menu name)* | Simple, zero extra IdP setup |
| **Session Duration** | `12 hours` (or `24 hours`) | Zero Trust → Access → Applications → Settings *(I haven't verified this menu name)* | Matches `ADMIN_SESSION_MAX_HOURS = 12` |

---

## 3. When Is a User Asked to Log In Again?

| User / Layer | Trigger | Threshold / Value | Source |
|---|---|---|---|
| **Customer (Public App)** | Idle inactivity | Never (`null`) | `CUSTOMER_IDLE_LOGOUT_MINUTES = null` (`timing.js`) |
| **Customer (Public App)** | Days since last full OTP login | `30` days (or if `sl_customer_login_at_v1` is missing, non-numeric, or >60s in the future) | `CUSTOMER_SESSION_MAX_DAYS = 30` (`timing.js`, `authService.js`) |
| **Customer (Public App)** | Refresh token fails (`TOKEN_REFRESHED` with no session) | Immediately (`Session ended, please sign in again`) | `useAuth.js` |
| **Customer (Public App)** | Role or phone changes in session | Immediately (`Please sign in again to continue`) | `useAuth.js` |
| **Customer (Public App)** | Sign-out in another public tab | Immediately (synced via `sl-public-auth-sync` / `sl_public_signout_ping_v1`; never affects admin) | `authService.js` + `useAuth.js` |
| **Admin (Admin App)** | Inactivity (`pointerdown`, `mousemove`, `keydown`, `scroll`, `touchstart`) | Warning at `29m` (`60`s countdown), sign-out at `30`m (paused during uploads) | `ADMIN_IDLE_TIMEOUT_MINUTES = 30`, `ADMIN_IDLE_WARNING_SECONDS = 60` (`timing.js`) |
| **Admin (Admin App)** | Absolute time since login | `12` hours (forces re-login + TOTP MFA; or if `sl_admin_login_at_v1` is exceeded) | `ADMIN_SESSION_MAX_HOURS = 12` (`timing.js`, `AdminProviders.jsx`) |
| **Admin (Admin App)** | Sign-out in another admin tab | Immediately (synced via `sl-admin-auth-sync` / `sl_admin_signout_ping_v1`; never affects public) | `adminAuthService.js` + `useAdminAuth.js` |
| **Admin (Admin App)** | MFA assurance drops to `aal1` when factor is enrolled | UI redirects to `/mfa-verify`; DB `public.is_admin()` blocks all admin reads & RPCs | `AdminRoute.jsx` + `016_admin_mfa_aal2.sql` |
| **Admin (Admin App)** | Non-admin / customer session | Signed out immediately with generic error (`Invalid email or password.`) | `adminAuthService.js` |
| **Cloudflare Access** | Access cookie expires | `12` hours (recommended) | Cloudflare Zero Trust Dashboard |

---

## 4. First Admin Login & Break-Glass MFA Recovery

### First Admin Login Checklist
1. Sign in at `https://admin.coimbatorerealestate.live/login` with your email and password (`npm run create-admin` creates the initial admin).
2. Open **Settings → Two-factor authentication (TOTP)** and enrol your authenticator app.
3. Save your TOTP secret / recovery codes in a password manager.
4. Sign out and sign back in to verify `aal2` TOTP verification works end-to-end.
5. Run `npm run check-admin-mfa` (and `npm run preflight`) from your laptop to confirm a verified TOTP factor is enrolled before deploying to production.

### Break-Glass Admin MFA Recovery (Local Laptop Only)
If you lose your authenticator device:
1. Run `npm run break-glass-mfa` (`tools/break-glass-unenroll-mfa.js`) from your laptop with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `ADMIN_EMAIL` in `tools/.env`.
2. This deletes all enrolled MFA factors for `ADMIN_EMAIL` using the service-role key. Once no verified factor exists in `auth.mfa_factors`, `public.is_admin()` allows `aal1` login again.
3. Alternatively, `npm run create-admin` (`tools/create-admin.js`) provisions or restores an admin profile.
4. **Re-enrol immediately** after using the break-glass script: sign in at `https://admin.coimbatorerealestate.live/login`, set up a new TOTP factor in **Settings**, and run `npm run check-admin-mfa` to confirm protection is restored.

---

## 5. What Is Enforced Where

| Rule / Control | Browser-only | Supabase-enforced | Cloudflare-enforced | Database-enforced (Postgres / RLS) |
|---|---|---|---|---|
| **OTP expiry (`300s`) & 6-digit code** | Shows `"Code valid for 5 minutes"` | Issues & expires OTP tokens | — | — |
| **OTP resend cooldown (`60s`)** | Countdown button (`OTP_RESEND_SECONDS`) | SMS / OTP rate limit | — | — |
| **Wrong OTP lock (`5` attempts)** | Locks Verify after 5 wrong codes (`OTP_MAX_WRONG_ATTEMPTS`) | Auth brute-force / rate limits | — | — |
| **Turnstile CAPTCHA** | Renders widget, resets per attempt (`TURNSTILE_TOKEN_SINGLE_USE`) | Verifies `captchaToken` with Turnstile Secret Key | Serves & validates Turnstile challenge | — |
| **Customer 30-day session cap** | Checks `sl_customer_login_at_v1` (`CUSTOMER_SESSION_MAX_DAYS`) | JWT expiry (`3600s`) & refresh token rotation | — | — |
| **Pending action (`30m` expiry & user match)** | `sl_pending_action_v1` (`PENDING_ACTION_MAX_MINUTES`) | — | — | — |
| **Public/Admin session isolation** | Separate `storageKey` (`sl-public-auth` vs `sl-admin-auth`) & separate sync channels | — | Separate Cloudflare Pages origins | `public.is_admin()` rejects non-admin `profiles.role` |
| **Admin idle (`30m`) & 12h absolute cap** | `AdminProviders` timers & warning modal | Optional plan-level session limits | Cloudflare Access session duration | — |
| **Admin role & MFA (`aal2`)** | `AdminRoute` & `adminAuthService` | Issues `aal1` vs `aal2` JWT claims | Cloudflare Access email allow-list + `.pages.dev` protection | `public.is_admin()` requires `role = 'admin'` AND `aal = 'aal2'` when a factor is enrolled |
| **Private tables & admin RPCs** | Omitted from `dist-public` (`check-split.js`) | — | — | RLS & `SECURITY DEFINER` RPCs (`property_private_*`, `price_history`, `enquiry_admin_data`, `customer_admin_data`) |
| **View deduplication (`60m`)** | Mock mode only (`VIEW_DEDUPE_MINUTES`) | — | — | `record_property_view` RPC enforces 60-min dedupe in Postgres |
| **Security headers & noindex** | `<meta name="robots" content="noindex,nofollow">` | — | `_headers` (`CSP`, `X-Frame-Options`, `X-Robots-Tag`, `Referrer-Policy`) | — |


