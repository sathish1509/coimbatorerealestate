# Live Test Runbook (Separate Test Supabase Project)

Use a **separate test Supabase project** (never your production project) to verify migrations, RLS policies, auth, and storage end to end.

---

## 1. Create the Test Supabase Project & Copy Keys

1. In [Supabase Dashboard](https://supabase.com/dashboard), click **New Project**, name it e.g. `coimbatore-realestate-test`, and save the database password.
2. Go to **Project Settings → API** and copy:
   - **Project URL** (`https://<test-ref>.supabase.co`)
   - **`anon` `public` key**
   - **`service_role` `secret` key** *(server/local-only — NEVER put in `client/.env`)*
3. Go to **Project Settings → Database → Connection string (URI)** and copy the Postgres URI (replace `[YOUR-PASSWORD]` with your DB password).

Put the values into the two files below:

**`client/.env`** (browser-safe values only):
```env
VITE_APP_MODE=live
VITE_SUPABASE_URL=https://<test-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-public-key>
VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA
VITE_SITE_URL=http://localhost:5173
VITE_MEDIA_BASE_URL=
```

**`tools/.env`** (copy from `tools/.env.example` — **service-role key and admin password go ONLY here**):
```env
DATABASE_URL=postgresql://postgres:<db-password>@db.<test-ref>.supabase.co:5432/postgres
SUPABASE_URL=https://<test-ref>.supabase.co
SUPABASE_ANON_KEY=<anon-public-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
ADMIN_EMAIL=test-admin@example.com
ADMIN_PASSWORD=TempTestPassword!123
ALLOW_SEED=true
SEED_PROJECT_REF=<test-ref>
TEST_CUSTOMER_PHONE=+919999999901
TEST_CUSTOMER_OTP=123456
TEST_CUSTOMER2_PHONE=+919999999902
TEST_CUSTOMER2_OTP=123456
```
> Change or delete the throwaway admin password after testing, and never reuse it in production.

---

## 2. Install Tools, Run Migrations & Create Test Admin

```powershell
cd tools
npm install
cd ..
npm run check-env
npm run migrate
npm run create-admin
```
Optional test data (only works when `ALLOW_SEED=true` and `SEED_PROJECT_REF` matches `<test-ref>`):
```powershell
npm run seed
```

---

## 3. Run the SQL RLS & Rules Test Suite

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the entire contents of [supabase/tests/rls_and_rules_test.sql](file:///f:/coimbatore-realestate/supabase/tests/rls_and_rules_test.sql) and click **Run**.
3. **Pass**: The query succeeds and the **Messages / Results** panel prints:
   ```text
   NOTICE:  ALL RLS AND RULE TESTS PASSED
   ```
   (Wrapped in `BEGIN ... ROLLBACK`, so zero test rows are left behind.)
4. **Fail**: Any `ERROR:` line (e.g., `Guest should see 0 rows...` or `insufficient_privilege` not caught) aborts the transaction and prints the failing assertion message.

---

## 4. Configure Supabase Dashboard Auth Settings (Test Project)

1. **Authentication → Providers → Phone**:
   - Enable **Phone** provider.
   - Under **Test Phone Numbers**, add fixed OTP pairs (no real SMS sent):
     ```text
     919999999901=123456
     919999999902=123456
     ```
2. **Authentication → Attack Protection**:
   - For the test project only, either **disable Turnstile CAPTCHA** or set the Turnstile Secret Key to Cloudflare's always-pass test secret (`1x0000000000000000000000000000000AA`).
3. **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:5173`.
   - Add `http://localhost:5173/**` to **Redirect URLs**.

---

## 5. Start the App in Live Mode & Run Automated Checks

1. Confirm `VITE_APP_MODE=live` in `client/.env`, then start the dev server:
   ```powershell
   npm run dev
   ```
2. In a second terminal, run the automated API, leak, and path tests:
   ```powershell
   npm run test:paths
   npm run api-security-check
   npm run check-leaks
   ```

---

## 6. Manual Guest Browser Checks (`http://localhost:5173`)

1. Open **View Page Source** (`Ctrl+U`) and **DevTools → Network** as a logged-out guest on `/`, `/lands`, and a property details page.
   - Confirm **no** `owner_name`, `owner_phone`, `survey_number`, `min_acceptable_price`, `commission_terms`, `internal_notes`, `latitude`, `longitude`, `map_link`, `map_embed_url`, or `price_history` appears.
2. Open a property photo URL directly in a new tab: confirm the image loads (`HTTP 200`).
3. Confirm the Storage list endpoint returns empty (`[]`) or `401`/`403` for `anon`:
   ```powershell
   curl.exe -X POST "https://<test-ref>.supabase.co/storage/v1/object/list/property-photos" `
     -H "apikey: <anon-public-key>" -H "Authorization: Bearer <anon-public-key>" `
     -H "Content-Type: application/json" -d "{\"prefix\":\"\",\"limit\":10}"
   ```

---

## 7. Final Test Checklist

| Check | Result |
| :--- | :--- |
| `npm run check-env` shows zero missing/dummy test vars | `[ ] PASS` / `[ ] FAIL` |
| `npm run migrate` applies `001`–`011` cleanly & skips on re-run | `[ ] PASS` / `[ ] FAIL` |
| `rls_and_rules_test.sql` prints `ALL RLS AND RULE TESTS PASSED` | `[ ] PASS` / `[ ] FAIL` |
| `npm run test:paths` passes | `[ ] PASS` / `[ ] FAIL` |
| `npm run api-security-check` prints `PASS` for all checks (including 2-customer isolation & storage list block) | `[ ] PASS` / `[ ] FAIL` |
| `npm run check-leaks` prints `PASS` | `[ ] PASS` / `[ ] FAIL` |
| Guest View Source & Network tab show zero private/owner/coordinate fields | `[ ] PASS` / `[ ] FAIL` |
| Public property photo URL loads directly (`HTTP 200`), while bucket listing returns empty/`401`/`403` | `[ ] PASS` / `[ ] FAIL` |

