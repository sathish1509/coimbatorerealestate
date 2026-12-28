# Platform Workflow & Rules

## 1. The Two Sites
- **Public Website (`https://coimbatorerealestate.live`)**: Built from `client/src/apps/public/` into `dist-public`. Uses Welcome Gate (`REQUIRE_LOGIN_FOR_SITE = true`), DiOTP OTP at sign-up and password reset, and phone + password sign-in (see `docs/OTP_DIOTP.md`). Contains zero admin code, routes, or internal fields.
- **Admin Workspace (`https://admin.coimbatorerealestate.live`)**: Built from `client/src/apps/admin/` into `dist-admin`. Protected by Cloudflare Access, email + password + Turnstile login, `profiles.role = 'admin'`, and TOTP MFA (`aal2`).

---

## 2. Visitor Browsing (No Login Required)
- Anyone can browse Home (`/`), Land Listings (`/lands`), About (`/about`), Contact (`/contact`), Sell Your Land (`/sell`), and Privacy Policy (`/privacy`).
- Direct **Call** (`tel:`) and **WhatsApp** (`https://wa.me/...`) buttons work without signing in.

---

## 3. Actions That Require Login
- Viewing full land details (`/lands/:slug`, controlled by `REQUIRE_LOGIN_TO_VIEW_LAND = true`).
- Saving/shortlisting a land (**Save**).
- Requesting exact location (**Request exact location**).
- Submitting an enquiry form (**Send enquiry**).
- Opening customer account pages (`/account`, `/account/saved`, `/account/profile`).

---

## 4. Customer OTP Login Steps
1. On `/login` or `/signup`, the customer enters a valid 10-digit Indian mobile number (`6–9...`) and completes the Cloudflare Turnstile check.
2. Turnstile tokens are single-use (`TURNSTILE_TOKEN_SINGLE_USE = true`): the widget resets after every send attempt (success or failure) and when **Change number** is tapped.
3. On the OTP screen, the user sees `"Code valid for 5 minutes"` (`OTP_EXPIRY_SECONDS = 300`) and a `60`s resend countdown (`OTP_RESEND_SECONDS = 60`).
4. After `5` wrong attempts (`OTP_MAX_WRONG_ATTEMPTS = 5`) or an expired code, verification locks for that code and the user must tap **Send a new code** (with a fresh Turnstile check).
5. Returning customers without a `customer_profiles` row are prompted for their name and Buy/Sell purpose before continuing.
6. Customers stay signed in across browser restarts (`CUSTOMER_IDLE_LOGOUT_MINUTES = null`), up to `30` days from their last full OTP login (`CUSTOMER_SESSION_MAX_DAYS = 30`). If `sl_customer_login_at_v1` is missing, non-numeric, or edited into the future, the app forces a new OTP login. Signing out in one public tab signs out all open public tabs (`sl-public-auth-sync`).

---

## 5. Deferred Login & Pending Actions
- If a guest clicks **Save**, **Request exact location**, **Send enquiry**, or opens a gated `/lands/:slug` page, the action is saved in `localStorage` (`sl_pending_action_v1`) with a timestamp before redirecting to `/login?next=<path>`.
- Pending actions expire after `30` minutes (`PENDING_ACTION_MAX_MINUTES = 30`), are never executed for a different user ID, and are cleared on explicit sign-out.
- Once OTP verification succeeds, `PublicProviders.completePendingAction` runs the saved action once, clears it, and returns the user to `next`.

---

## 6. Customer Account Pages
- `/account`: View submitted enquiries and their customer-safe status steps.
- `/account/saved`: View and manage saved/shortlisted lands.
- `/account/profile`: Update name, email, and Buy/Sell purpose, or permanently delete their account (`delete_own_account` RPC).

---

## 7. Admin Path (Cloudflare Access → Password → MFA → Role Check)
1. **Cloudflare Access** gates both `admin.coimbatorerealestate.live` and the admin `*.pages.dev` URL before the app loads.
2. **Sign in (`/login`)**: Email + password + Turnstile. Immediately checks `profiles.role === 'admin'`; any non-admin (including a customer account) is signed out and shown `"Invalid email or password."`.
3. **TOTP MFA (`/mfa-verify` + Database)**: When TOTP MFA is enabled in **Settings**, `AdminRoute` requires `aal2` on every admin route AND Postgres `public.is_admin()` (`016_admin_mfa_aal2.sql`) requires `auth.jwt() ->> 'aal' = 'aal2'` whenever a verified factor exists in `auth.mfa_factors`. If assurance drops to `aal1`, the database returns 0 admin rows / denies admin RPCs and the UI redirects to `/mfa-verify`. Break-glass recovery: `npm run break-glass-mfa` from your laptop using `SUPABASE_SERVICE_ROLE_KEY`.
4. **Idle timeout**: Activity (`pointerdown`, `mousemove`, `keydown`, `scroll`, `touchstart`) resets the `30`-minute timer (`ADMIN_IDLE_TIMEOUT_MINUTES = 30`). At `60` seconds before sign-out (`ADMIN_IDLE_WARNING_SECONDS = 60`), a warning modal offers **Stay signed in**. The idle timer pauses while a photo or logo upload is running.
5. **Absolute cap & session end**: After `12` hours from login (`ADMIN_SESSION_MAX_HOURS = 12`), the admin is signed out even if active and must re-authenticate (including MFA). Unexpected session expiry shows `"Your session ended"` while keeping unsaved form state in React memory (never written to `localStorage`/`sessionStorage`).
6. **Separate storage & tab sync**: Public (`sl-public-auth`, `sl-public-auth-sync`) and Admin (`sl-admin-auth`, `sl-admin-auth-sync`) use separate `storageKey` and tab-sync channels so sessions and sign-outs never mix.

---

## 8. Seller-to-Listing Process
1. A seller submits land details via `/sell` (`purpose: 'sell'`).
2. The enquiry appears in Admin **Enquiries** (`/enquiries`) with status `New`.
3. The admin updates status along the seller pipeline: `New` → `Contacted` → `Visit scheduled` → `Visited` → `Documents verified` → `Listed` (or `Rejected`).
4. From an enquiry, the admin can click **Create listing** (`/properties/new?fromEnquiry=<id>`) to pre-fill a new property draft, upload compressed photos (EXIF GPS stripped), add private owner/survey/commission details, and publish.

---

## 9. Location Requests
- Signed-in buyers can click **Request exact location** on a land listing.
- The app creates a `location_request` enquiry (deduplicated per user + property) so the admin can coordinate and share the exact location during a site visit.

---

## 10. View Tracking & Rules
- When a signed-in customer opens `/lands/:slug`, `record_property_view` records a view.
- Repeat views of the same property by the same user within `60` minutes (`VIEW_DEDUPE_MINUTES = 60`) are de-duplicated.
- Admin views are never recorded.
- Views older than `18` months (`VIEW_RETENTION_MONTHS = 18`) are cleaned up via `tools/cleanup-views.js`.
- The admin **Land views** page (`/views`) displays the report via `admin_get_land_views_report`.

---

## 11. Timing & Limit Table (`client/src/shared/config/timing.js`)

| Constant | Value | Meaning |
|---|---|---|
| `OTP_RESEND_SECONDS` | `60` | Wait seconds before OTP resend |
| `OTP_EXPIRY_SECONDS` | `300` | OTP validity (5 minutes) |
| `OTP_MAX_WRONG_ATTEMPTS` | `5` | Wrong OTP tries before requiring a new code |
| `CUSTOMER_SESSION_MAX_DAYS` | `30` | Days from last OTP login before re-login |
| `CUSTOMER_IDLE_LOGOUT_MINUTES` | `null` | No idle logout for customers |
| `ADMIN_IDLE_TIMEOUT_MINUTES` | `30` | Admin inactivity timeout |
| `ADMIN_IDLE_WARNING_SECONDS` | `60` | Warning modal countdown before admin idle sign-out |
| `ADMIN_SESSION_MAX_HOURS` | `12` | Absolute admin session cap |
| `PENDING_ACTION_MAX_MINUTES` | `30` | Max age for deferred Save/Enquiry actions |
| `VIEW_DEDUPE_MINUTES` | `60` | View tracking deduplication window |
| `VIEW_RETENTION_MONTHS` | `18` | View log retention period |
| `PRICE_CHANGE_CONFIRM_PERCENT` | `30` | Quick-edit price change confirmation threshold |
| `RECENTLY_VIEWED_MAX` | `10` | Max recently viewed IDs stored locally |
| `TURNSTILE_TOKEN_SINGLE_USE` | `true` | Reset Turnstile after every send attempt |

---

## 12. What Each Role Can See
- **Visitor (Unauthenticated)**: Public listing cards/summaries, public business contact info, About/Privacy pages.
- **Customer (Authenticated)**: Everything visitors see + full public property details, their own enquiries (`customer_enquiries`), their own saved lands, and their own profile. Cannot see `property_private_location`, `property_private_details`, `price_history`, `enquiry_admin_data`, or `customer_admin_data`.
- **Admin (`profiles.role = 'admin'` + MFA)**: Everything in the admin workspace including private owner/survey/commission/min-price details, exact coordinates, price history, internal notes, customer CRM tags/follow-ups, site visits, and land view reports.

---

## 13. Deletion & Anonymisation
- **Customer self-deletion**: From `/account/profile`, a customer can delete their own account (`delete_own_account` RPC), signing them out and clearing local session/pending data.
- **Admin customer anonymisation**: From `/customers`, the admin can anonymise a customer (`admin_anonymise_customer` RPC) when needed for privacy/compliance.

---

## 14. Costs That Grow Over Time
- **SMS OTP**: Billed per OTP sent by your SMS provider (Twilio/MSG91); mitigated by `OTP_RESEND_SECONDS = 60` and Turnstile CAPTCHA.
- **Supabase Storage**: Property photos and brand logos; mitigated by client-side compression (~1600px) and orphan cleanup (`tools/list-orphan-storage.js`).
- **Supabase Postgres**: `property_views` grows with traffic; mitigated by `VIEW_DEDUPE_MINUTES = 60` and `VIEW_RETENTION_MONTHS = 18` cleanup (`tools/cleanup-views.js`).
- **Cloudflare Pages**: Static bandwidth is generous; splitting `dist-public` and `dist-admin` keeps public bundle size smaller.

---

## 15. Manual Dashboard Steps & Enforcement Matrix
See [docs/DEPLOYMENT.md](file:///f:/coimbatore-realestate/docs/DEPLOYMENT.md) and [docs/SESSION_SETTINGS.md](file:///f:/coimbatore-realestate/docs/SESSION_SETTINGS.md) (including the **What Is Enforced Where** table) for the exact Cloudflare Pages, Cloudflare Access, Cloudflare Turnstile, Supabase Authentication, and Postgres RLS enforcement layers.

