# Deployment Guide (Cloudflare Pages + Supabase)

1. **Supabase Setup**:
   - Run `supabase/migrations/001_schema.sql` → `004_seed.sql` in order.
   - Enable Phone Auth + SMS provider (with India DLT template) and Cloudflare Turnstile Secret Key in Supabase Dashboard.
   - Create your admin user in **Authentication → Users** and promote via:
     ```sql
     update public.profiles
     set role = 'admin'
     where id = (select id from auth.users where email = 'your-admin-email@example.com');
     ```

2. **Cloudflare Pages**:
   - Connect your Git repository.
   - **Build command**: `npm --prefix client install && npm run build`
   - **Build output directory**: `client/dist`
   - **Environment variables** (in Cloudflare Pages → Settings → Environment variables):
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
     - `VITE_TURNSTILE_SITE_KEY`
   - `client/public/_redirects` (`/* /index.html 200`) handles client-side routing automatically.

