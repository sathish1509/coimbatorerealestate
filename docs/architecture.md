# Architecture

The client application is organized by **business domain** (`features/`), with strict unidirectional dependencies:

```text
app/ (router, providers, guards)
  └── features/<domain>/ (pages, domain components, index.js)
        ├── components/ (ui/, layout/)
        ├── hooks/ (shared hooks)
        ├── services/ (real Supabase + mock localStorage behind one interface)
        ├── lib/ (pure helpers: formatters, validators, imageCompression, supabaseClient)
        └── config/ (business.js, constants.js, env.js)
```

## Rules
- **Feature isolation**: Features only import from another feature via its public `index.js` barrel.
- **Thin pages**: Pages compose components and call hooks; all data access lives in `services/`.
- **Lazy admin isolation**: `app/router.jsx` loads `features/admin/*` and `AccountPage` via `React.lazy()`, so public visitors never download admin code.
- **No mock mode in production**: `config/env.js` sets `IS_MOCK_MODE = !import.meta.env.PROD && ...`.
- **No secrets in client**: `tools/` holds `DATABASE_URL` and local scripts; `client/` only uses public `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_TURNSTILE_SITE_KEY`.






