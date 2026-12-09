# Authentication & Deferred Login Flow

## Guest Browsing
- Public pages (`/`, `/lands`, `/lands/:slug`, `/about`, `/contact`, `/sell`, `/privacy`) are open to guests.
- `Call` (`tel:`) and `WhatsApp` (`https://wa.me/...`) buttons work without logging in.

## Deferred Login (`pendingAction`)
- Login is requested when a guest opens a gated land details page (`REQUIRE_LOGIN_TO_VIEW_LAND = true`), clicks **Save**, **Request exact location**, submits **Send enquiry**, or visits `/account/*`.
- Before redirecting to `/login?next=<path>`, the action (`view_land`, `save`, `location_request`, or `enquiry` + form values + `returnTo`) is saved in `localStorage` (`sl_pending_action_v1`).
- After OTP verification completes, `AppProviders.completePendingAction(userId)` completes the pending action and returns the user directly to `next` (landing on the requested land with no double clicking). Once logged in, `PropertyDetailsPage` calls `record_property_view` once per page load.

## Phone OTP + Cloudflare Turnstile (Customers)
1. **Sign up (`/signup`)**: Full name → 10-digit Indian phone (`/^[6-9]\d{9}$/`) → Buy/Sell toggle → Privacy consent → Turnstile CAPTCHA → `Send OTP`.
2. **Sign in (`/login`)**: 10-digit phone → Turnstile CAPTCHA → `Send OTP`. Returning users without a `customer_profiles` row are prompted for name and purpose after OTP verification.
3. **OTP Step**: 6-digit `one-time-code` input, `Verify`, `Resend` with 60-second cooldown + fresh Turnstile token, and `Change number`.
4. Turnstile tokens are single-use and reset after every OTP request.

## Admin Auth
- Separate email + password login at `/admin/login`.
- Protected by `AdminRoute` (`profiles.role === 'admin'`) and Supabase RLS (`public.is_admin()`). No public admin registration.
- Create the first admin locally using `npm run create-admin` (reads `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` from `tools/.env`).

## Supabase Dashboard Settings (SMS, Test Numbers & Attack Protection)
- **SMS Provider**: Enter Twilio or MSG91 credentials in **Supabase Dashboard → Authentication → Providers → Phone** (never in client code).
- **Test Phone Numbers**: Add test numbers in **Supabase Dashboard → Authentication → Providers → Phone → Test Phone Numbers** (and `supabase/config.toml` for local dev), e.g. `+919999999999=123456`, `+919843011204=123456`.
- **Attack Protection & Rate Limits**: Enable Cloudflare Turnstile (`Secret Key`) under **Authentication → Attack Protection** and set SMS OTP rate limit to at least 1 OTP per 60 seconds per number.

