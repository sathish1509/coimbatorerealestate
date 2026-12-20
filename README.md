# Coimbatore Real Estate

Production-grade land-marketing platform for Coimbatore, Tamil Nadu, split into two isolated frontend builds (**Public** and **Admin**) sharing common UI/domain utilities.

## Tech Stack
- **Frontend (`client/`)**: React 18, Vite 6 (separate `vite.public.config.js` and `vite.admin.config.js`), Tailwind CSS v4 (plain JSX), React Router v7, `react-helmet-async`, `browser-image-compression`, `lucide-react`, Cloudflare Turnstile.
- **Backend (`supabase/`)**: Supabase Auth (Phone SMS OTP + Turnstile for customers on the public app; Email + Password + Turnstile + TOTP MFA for admin on the admin app), Postgres with Row Level Security (RLS), and Storage (`property-photos`).
- **Local Tooling (`tools/`)**: Local-only migration, seed, and split-verification scripts (`migrate.js`, `seed.js`, `check-dist.js`, `check-split.js`, `preflight.js`); never shipped to the browser.

## Project Structure
```text
repo-root/
  README.md
  docs/                         architecture, database, auth-flow, DEPLOYMENT, go-live-checklist
  supabase/migrations/          001_schema.sql .. 008_*.sql
  tools/                        local-only DB migration, seed & build-verification scripts
  client/
    vite.public.config.js       public build -> dist-public (port 5173)
    vite.admin.config.js        admin build  -> dist-admin  (port 5174)
    eslint.config.js            forbids public/shared from importing apps/admin
    src/
      apps/public/              public entry (main.jsx, router, PublicProviders, index.html, public/)
      apps/admin/               admin entry  (main.jsx, router, AdminProviders, pages, services, index.html, public/)
      shared/                   shared ui, layout, config, hooks, lib, styles, public features & services
```

## Run in Mock Mode (Zero Keys Required)
```bash
npm --prefix client install
npm run dev:public   # http://localhost:5173
npm run dev:admin    # http://localhost:5174
```
- **Customer OTP (Public)**: any valid 10-digit Indian mobile (`6–9...`) accepts `123456`.
- **Admin (Admin app)**: `admin@example.com` / `admin123`.
- **Note**: Production builds (`npm run build:public`, `npm run build:admin`, `npm run build:all`) never fall back to mock mode.

## Verification & Preflight
- `npm run check-env`: verify `client/.env` and `tools/.env`.
- `npm run build:all`: build both `client/dist-public` and `client/dist-admin` (with live-mode build gate).
- `npm run check-dist`: scan both `dist-public` and `dist-admin` for secrets or demo credentials.
- `npm run check-split`: verify `dist-public` contains zero admin chunks, routes, or internal fields.
- `npm run preflight`: run env check, `build:all`, `check-dist`, and `check-split`.

## Deployment
See [docs/DEPLOYMENT.md](file:///f:/coimbatore-realestate/docs/DEPLOYMENT.md) for the two Cloudflare Pages project configurations (`coimbatore-realestate` and `coimbatore-realestate-admin`).
