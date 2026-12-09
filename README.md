# Coimbatore Real Estate

Production-grade land-marketing website for Coimbatore, Tamil Nadu, organized by **business domain**.

## Tech Stack
- **Frontend (`client/`)**: React 18, Vite 6, Tailwind CSS v4 (plain JSX), React Router v7, `react-helmet-async`, `browser-image-compression`, `lucide-react`, Cloudflare Turnstile.
- **Backend (`supabase/`)**: Supabase Auth (Phone SMS OTP + Turnstile for customers; Email + Password for admin), Postgres with Row Level Security (RLS), and Storage (`property-photos`).
- **Local Tooling (`tools/`)**: Local-only migration & seed scripts (`migrate.js`, `seed.js`); never shipped to the browser.

## Quick Setup & Switching from Mock to Live
1. `cd client && npm install` and `cd ../tools && npm install`
2. Run `npm run check-env` to see which variables in `client/.env` and `tools/.env` are still dummy.
3. Run `npm run dev` (starts in `VITE_APP_MODE=mock` with localStorage demo data).
4. To go live:
   - Create a Supabase project, fill `client/.env` and `tools/.env` with real values, and set `VITE_APP_MODE=live`.
   - Run `npm run migrate` (applies `001`–`008` in order; skips `004_seed.sql`).
   - Run `npm run create-admin` to create the admin user and set `profiles.role = 'admin'`.
   - Configure Phone Auth, SMS provider keys, DLT template, test numbers, and Turnstile Secret Key in the Supabase Dashboard.
   - See [GO_LIVE_NEEDS.md](file:///f:/coimbatore-realestate/GO_LIVE_NEEDS.md) for the complete step-by-step launch checklist.
```text
repo-root/
  README.md
  docs/                  architecture, database, auth-flow, deployment, go-live-checklist
  supabase/migrations/   001_schema.sql .. 004_seed.sql
  tools/                 local-only DB migration & seed scripts
  client/
    src/
      app/               App.jsx, router.jsx (lazy admin/account), AppProviders, route guards
      config/            business.js, constants.js, env.js
      lib/               supabaseClient, formatters, validators, linkBuilders, imageCompression
      services/          domain data access (real Supabase + mock localStorage)
      features/          properties, enquiries, visits, customers, admin, content
      components/        ui/ and layout/
      hooks/             useAuth, useMediaQuery, useDebounce
      styles/            index.css, tokens.js
```

## Run in Mock Mode (Zero Keys Required)
```bash
npm --prefix client install
npm run dev
```
- **Customer OTP**: any valid 10-digit Indian mobile (`6–9...`) accepts `123456`.
- **Admin**: `admin@example.com` / `admin123`.
- **Note**: Production builds (`npm run build`) never fall back to mock mode.

## Connect Supabase
1. Copy `client/.env.example` → `client/.env` and set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`.
2. Run migrations in `supabase/migrations/` in order (see `supabase/README.md`).

## Build & Deploy to Cloudflare Pages
- **Build command**: `npm --prefix client install && npm run build`
- **Output directory**: `client/dist` (includes `public/_redirects` for SPA routing)
