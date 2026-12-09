# Go-Live Needs & Launch Guide

Every dummy/placeholder item in the repository is listed below, followed by the exact ordered steps to launch against a live Supabase project and Cloudflare Pages.

---

## 1. Every Dummy Value to Replace

| Variable / Setting | What Is Needed | Where to Get It | Where to Put It |
| :--- | :--- | :--- | :--- |
| `VITE_APP_MODE` | Set to `live` | Set `live` once Supabase values are ready | `client/.env` & Cloudflare Pages env vars |
| `VITE_SUPABASE_URL` | Live Supabase Project URL (`https://<ref>.supabase.co`) | Supabase Dashboard → **Project Settings → API** | `client/.env` & Cloudflare Pages env vars |
| `VITE_SUPABASE_ANON_KEY` | Live Supabase `anon` public key | Supabase Dashboard → **Project Settings → API** | `client/.env` & Cloudflare Pages env vars |
| `VITE_TURNSTILE_SITE_KEY` | Real Cloudflare Turnstile Site Key | Cloudflare Dashboard → **Turnstile** | `client/.env` & Cloudflare Pages env vars |
| `VITE_SITE_URL` | Live production origin (e.g. `https://coimbatorealestate.in`) | Cloudflare Pages / custom domain | `client/.env` & Cloudflare Pages env vars |
| `VITE_MEDIA_BASE_URL` | Optional CDN / R2 base URL (leave empty for Supabase Storage) | Cloudflare R2 (if switching later) | `client/.env` & Cloudflare Pages env vars |
| `DATABASE_URL` | Postgres connection string (`postgresql://postgres:...@db.<ref>.supabase.co:5432/postgres`) | Supabase Dashboard → **Project Settings → Database** | `tools/.env` (local only) |
| `SUPABASE_URL` | Live Supabase Project URL | Supabase Dashboard → **Project Settings → API** | `tools/.env` (local only) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role key (**never** in `client/` or `VITE_`) | Supabase Dashboard → **Project Settings → API** | `tools/.env` (local only) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Owner's real admin sign-in credentials | Chosen by business owner | `tools/.env` (local only) |
| Turnstile Secret Key | Server-side Turnstile secret | Cloudflare Dashboard → **Turnstile** | Supabase Dashboard → **Authentication → Attack Protection** |
| SMS Provider Keys (Twilio / MSG91) | Account SID / Auth Key / Sender ID | Twilio or MSG91 account | Supabase Dashboard → **Authentication → Providers → Phone** |
| `DEFAULT_BUSINESS` (`phone`, `whatsapp`, `email`, `address`, `opening_hours`, `about_story`) | Real Coimbatore business contact & story | Business owner | [client/src/config/business.js](file:///f:/coimbatore-realestate/client/src/config/business.js) & **Admin → Settings** |

---

## 2. Ordered Steps to Go Live

1. **Create Supabase project & fill env files**:
   - Copy `tools/.env.example` → `tools/.env` and fill `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
   - Fill `client/.env` with real `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`, `VITE_SITE_URL`, and `VITE_APP_MODE=live`.
   - Run `npm run check-env` to verify zero dummy values remain.
2. **Run migrations in order**:
   - Run `npm run migrate` (executes `001_schema.sql` through `008_storage_indexes_and_brand_bucket.sql`, excluding `004_seed.sql`).
3. **Create the admin account**:
   - Run `npm run create-admin` (creates the auth user and sets `profiles.role = 'admin'`).
4. **DLT registration & SMS provider setup (India)**:
   - Register DLT Entity ID, Header/Sender ID, and OTP template:
     `Your Coimbatore Real Estate verification code is {#var#}. Valid for 10 minutes. Do not share this code with anyone.`
   - Enter Twilio or MSG91 credentials in **Supabase Dashboard → Authentication → Providers → Phone**.
5. **Enable Phone sign-in, Test Numbers & Turnstile in Supabase**:
   - Enable Phone provider and confirmations.
   - Add staging test phone numbers (e.g. `+919999999999=123456`) under **Test Phone Numbers** if needed.
   - Enable **Cloudflare Turnstile** under **Authentication → Attack Protection** and paste the Turnstile Secret Key.
   - Set OTP rate limits (minimum 60 seconds cooldown).
6. **Configure Redirect URLs**:
   - In **Supabase Dashboard → Authentication → URL Configuration**, set Site URL to `VITE_SITE_URL` and add `http://localhost:5173/**` + `https://<your-domain>/**` to Redirect URLs.
7. **Upload real lands & photos**:
   - Sign in at `/admin/login`, update **Admin → Settings**, and add verified Coimbatore lands with private pins and owner details.
8. **Deploy to Cloudflare Pages**:
   - Build command: `npm --prefix client run build`
   - Output directory: `client/dist`
   - Add all `VITE_*` environment variables in Cloudflare Pages → **Settings → Environment variables**.
   - Attach your custom domain and enforce HTTPS (`Full (strict)`).
9. **Run security tests against the real project**:
   - Run `supabase/tests/rls_and_rules_test.sql` in Supabase SQL Editor (wrapped in `BEGIN ... ROLLBACK`).
   - Run `npm run list-orphans` periodically to confirm no orphaned files exist in `property-photos` or `brand`.
10. **Final Go-Live Verification**:
    - [ ] Guest receives 0 rows from `property_private_location`, `property_private_details`, `price_history`, `enquiries`, `customer_profiles`.
    - [ ] Customer receives 0 rows from private tables, cannot read `internal_notes`, cannot update property price/status, cannot change `profiles.role`.
    - [ ] Deferred login works for Save, Request exact location, and Send enquiry.
    - [ ] Admin can create/edit/publish/quick-edit/mark-sold/delete properties (and deleted photos are removed from Storage).
    - [ ] Zero horizontal scroll across `320px`–`1440px`.

