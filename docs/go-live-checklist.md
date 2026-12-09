# Go-Live Completion Checklist

Every placeholder in the codebase is marked with `// DUMMY:`. Complete each section below before launching to production.

---

## 1. All `// DUMMY:` Items Found in Codebase

| File | Dummy Item | Real Value Needed | Where to Get / Set |
| :--- | :--- | :--- | :--- |
| [client/src/config/business.js](file:///F:/coimbatore-realestate/client/src/config/business.js) | `business_name`, `tagline`, `logo_url`, `phone`, `whatsapp`, `email`, `address`, `opening_hours`, `about_story`, `about_photo_url` | Real business identity, contact info, and founder story/photo | Update in `client/src/config/business.js` and **Admin → Settings** (`business_settings` table) |
| [client/src/config/env.js](file:///F:/coimbatore-realestate/client/src/config/env.js) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY` | Live Supabase URL, `anon` public key, and Turnstile site key | Supabase Dashboard → **Project Settings → API** & Cloudflare Dashboard → **Turnstile** → `client/.env` |
| [client/src/services/authService.js](file:///F:/coimbatore-realestate/client/src/services/authService.js) | `admin@example.com` / `admin123` (dev mock mode only) | Real admin email + password in Supabase Auth | Supabase Dashboard → **Authentication → Users** + `profiles.role = 'admin'` |
| [client/src/services/mockStore.js](file:///F:/coimbatore-realestate/client/src/services/mockStore.js) | `SEED_PROPERTIES`, `SEED_ENQUIRIES` | Real listings & enquiries in Supabase | **Admin → Add property** once connected to Supabase |
| [tools/.env.example](file:///F:/coimbatore-realestate/tools/.env.example) | `DATABASE_URL` | Live Postgres connection string (local migration scripts only) | Supabase Dashboard → **Project Settings → Database** → `tools/.env` |
| [supabase/migrations/004_seed.sql](file:///F:/coimbatore-realestate/supabase/migrations/004_seed.sql) | Sample `business_settings` & 3 sample `properties` | Replace or delete sample rows after testing | Supabase Dashboard → **Table Editor** or **Admin** |

---

## 2. Accounts, Keys & SMS/OTP Setup

- [ ] **Supabase**: Copy `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` into `client/.env` and Cloudflare Pages env vars.
- [ ] **Cloudflare Turnstile**: Set `VITE_TURNSTILE_SITE_KEY` in `client/.env` and paste Turnstile **Secret Key** into Supabase Dashboard → **Authentication → Attack Protection**.
- [ ] **India SMS / DLT**: Register DLT Entity ID, Sender ID, and OTP template; configure Twilio or MSG91 credentials in Supabase Dashboard (never in `client/`). Add Test Phone Numbers for staging.
  - Exact DLT OTP template wording: `Your Coimbatore Real Estate verification code is {#var#}. Valid for 10 minutes. Do not share this code with anyone.`

---

## 3. Supabase Dashboard & Migrations

- [ ] Run `supabase/migrations/001_schema.sql` → `007_price_history.sql` in order (or `npm run migrate` using `tools/.env`).
- [ ] **RLS Privacy Test**: Verify that both an unauthenticated guest and a logged-in customer receive **0 rows** when querying `property_private_details` and `property_private_location` directly via the Supabase REST API.
- [ ] Enable Phone sign-in, CAPTCHA protection, rate limits (60s+), and redirect URLs (`http://localhost:5173` + production domain).
- [ ] Verify `property-photos` storage bucket exists (public read, admin-only write).
- [ ] Create admin user in **Authentication → Users** and promote:
  ```sql
  update public.profiles
  set role = 'admin'
  where id = (select id from auth.users where email = 'your-admin-email@example.com');
  ```

---

## 4. Content, Legal & Deployment

- [ ] Replace dummy listings, upload real plot photos (EXIF GPS stripped automatically), and verify private lat/lng pins in Admin.
- [ ] Update business info, logo, and founder story/photo in **Admin → Settings**.
- [ ] Review Privacy Policy and verify RERA / Patta / DTCP documents before publishing.
- [ ] Deploy `client/dist` to Cloudflare Pages with custom domain and HTTPS (`Full (strict)`).

---

## 5. Final Go-Live Test List

- [ ] Test that a guest and a customer cannot read `property_private_details`, `property_private_location`, or `price_history` (zero rows via Supabase API), and cannot update `properties` or `property_private_details`.
- [ ] Verify public Property details, cards, meta tags, and network responses contain no coordinates, map links, owner name/phone, survey number, minimum price, commission, or internal notes.
- [ ] Guest browsing works on `/`, `/lands`, `/lands/:slug`, `/about`, `/contact`, `/sell`, `/privacy`.
- [ ] Call & WhatsApp buttons work for guests without login and contain only the place name (no coordinates).
- [ ] Guest Save / Request exact location / Send enquiry redirects to `/login?next=...`, completes Turnstile + OTP, and executes automatically.
- [ ] Returning customer without profile is prompted for name & purpose.
- [ ] Customer cannot access `/admin/*`, other users' enquiries, or `internal_notes`.
- [ ] Admin can add/edit/publish/mark-sold properties, compress & upload EXIF-free photos, view private map & Directions, send location on WhatsApp, and mark location shared.
- [ ] Zero horizontal scroll at `320px`, `360px`, `390px`, `412px`, `768px`, `1024px`, `1440px`.

