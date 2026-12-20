# Architecture

The client application is split into two isolated apps (**Public** and **Admin**) sharing common UI, config, hooks, and public-safe services:

```text
client/src/
  apps/public/    Public storefront & customer portal (main.jsx, router, PublicProviders, index.html, public/)
  apps/admin/     Owner-only admin workspace (main.jsx, router, AdminProviders, AdminRoute, pages, components, services, lib, index.html, public/)
  shared/         Shared UI, layout, config, hooks, lib, styles, public features & public-safe services
```

## Rules
- **Strict public/admin isolation**: `client/eslint.config.js` (`no-restricted-imports`) and `tools/check-split.js` enforce that `src/apps/public/` and `src/shared/` never import from `src/apps/admin/`.
- **Separate builds & origins**: `vite.public.config.js` outputs `client/dist-public`; `vite.admin.config.js` outputs `client/dist-admin`. Cross-site links read `VITE_SITE_URL`, `VITE_PUBLIC_SITE_URL`, and `VITE_ADMIN_URL` (no hardcoded domains).
- **Separate auth storage**: Public and Admin Supabase clients use distinct `auth.storageKey` values (`sl-public-auth` vs `sl-admin-auth`) so sessions never mix.
- **No mock mode in production**: `shared/config/env.js` sets `IS_MOCK_MODE = import.meta.env.DEV && APP_MODE === 'mock'`, and `vite.shared.js` blocks production builds if `VITE_APP_MODE !== 'live'` or dummy values are present.
- **No secrets in client**: `tools/` holds `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and local scripts; `client/` only uses public `VITE_*` variables.
