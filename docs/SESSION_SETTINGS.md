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
| **Customer (Public App)** | Days since last full OTP login | `30` days | `CUSTOMER_SESSION_MAX_DAYS = 30` (`timing.js`) |
| **Customer (Public App)** | Refresh token fails / revoked | Immediately (`Session ended, please sign in again`) | `authService` / `useAuth` |
| **Customer (Public App)** | Role or phone changes in session | Immediately (`Please sign in again to continue`) | `useAuth` |
| **Customer (Public App)** | Sign-out in another browser tab | Immediately (synced via `BroadcastChannel` + `storage`) | `useAuth` |
| **Admin (Admin App)** | Inactivity (pointer, key, scroll, touch) | Warning at `29m` (`60`s countdown), sign-out at `30`m (paused during uploads) | `ADMIN_IDLE_TIMEOUT_MINUTES = 30`, `ADMIN_IDLE_WARNING_SECONDS = 60` (`timing.js`) |
| **Admin (Admin App)** | Absolute time since login | `12` hours (forces re-login + TOTP MFA) | `ADMIN_SESSION_MAX_HOURS = 12` (`timing.js`) |
| **Admin (Admin App)** | MFA assurance drops to `aal1` | Immediately redirected to `/mfa-verify` | `AdminRoute` + `useAdminAuth` |
| **Admin (Admin App)** | Non-admin / customer session | Signed out immediately with generic error | `adminAuthService` |
| **Cloudflare Access** | Access cookie expires | `12` hours (recommended) | Cloudflare Zero Trust Dashboard |

