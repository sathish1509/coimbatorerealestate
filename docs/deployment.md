# Deployment Guide (Cloudflare Pages)

This repository builds and deploys **two separate Cloudflare Pages projects** from the same `client/` root so the public website contains zero admin code, routes, or internal fields.

---

## 1. Public Site (`coimbatore-realestate`)

- **Custom domain**: `https://coimbatorerealestate.live`
- **Cloudflare Pages Project Name**: `coimbatore-realestate`
- **Root directory**: `client`
- **Build command**: `npm install && npm run build:public`
- **Build output directory**: `dist-public`

### Environment Variables (Production & Preview)
| Variable | Value / Example |
|---|---|
| `VITE_APP_MODE` | `live` |
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase `anon` public key |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile public site key |
| `VITE_SITE_URL` | `https://coimbatorerealestate.live` |
| `VITE_MEDIA_BASE_URL` | Optional CDN/R2 origin (or leave empty) |

---

## 2. Admin Site (`coimbatore-realestate-admin`)

- **Custom domain**: `https://admin.coimbatorerealestate.live`
- **Cloudflare Pages Project Name**: `coimbatore-realestate-admin`
- **Root directory**: `client`
- **Build command**: `npm install && npm run build:admin`
- **Build output directory**: `dist-admin`

### Environment Variables (Production & Preview)
| Variable | Value / Example |
|---|---|
| `VITE_APP_MODE` | `live` |
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase `anon` public key |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile public site key |
| `VITE_SITE_URL` | `https://admin.coimbatorerealestate.live` |
| `VITE_ADMIN_URL` | `https://admin.coimbatorerealestate.live` |
| `VITE_PUBLIC_SITE_URL` | `https://coimbatorerealestate.live` |
| `VITE_MEDIA_BASE_URL` | Optional CDN/R2 origin (or leave empty) |

---

## 3. Secrets That Must NEVER Be Set in Cloudflare Pages

Never add any of the following to either Cloudflare Pages project (Vite bundles all `VITE_*` variables into client JavaScript):
- `SUPABASE_SERVICE_ROLE_KEY` (service-role key)
- SMS provider keys / secrets (Twilio, MSG91, Fast2SMS, etc.)
- Cloudflare Turnstile **Secret Key** (only the public **Site Key** goes in `VITE_TURNSTILE_SITE_KEY`)
- `DATABASE_URL` or Postgres database password

> [!IMPORTANT]
> Vite bakes `VITE_*` environment variables into static JS/HTML **at build time**. After adding or changing any environment variable in Cloudflare Pages, trigger a **new deployment** for the change to take effect.

---

## 4. Manual Dashboard Steps

1. **Attach Custom Domains (Cloudflare Pages)**
   - On `coimbatore-realestate` → **Custom domains** → attach `coimbatorerealestate.live` (and `www.coimbatorerealestate.live` redirect if desired).
   - On `coimbatore-realestate-admin` → **Custom domains** → attach `admin.coimbatorerealestate.live`.

2. **Cloudflare Zero Trust / Access (Admin Protection)**
   - Create an Access Application protecting `admin.coimbatorerealestate.live`.
   - **Also** protect the admin project's default `*.pages.dev` URL (e.g. `coimbatore-realestate-admin.pages.dev`) so the admin app cannot be reached unauthenticated via the `.pages.dev` hostname.

3. **Supabase Auth URL Configuration**
   - In **Supabase Dashboard → Authentication → URL Configuration**:
     - **Site URL**: `https://coimbatorerealestate.live`
     - **Redirect URLs**: add both `https://coimbatorerealestate.live/**` and `https://admin.coimbatorerealestate.live/**`.

4. **Cloudflare Turnstile Hostnames**
   - In **Cloudflare Dashboard → Turnstile → Widget Settings → Hostname Management**, add:
     - `coimbatorerealestate.live`
     - `admin.coimbatorerealestate.live`
     - `localhost` (for local testing)

5. **Admin TOTP MFA**
   - Sign in at `https://admin.coimbatorerealestate.live/login` and open **Settings → Two-factor authentication (TOTP)** to enrol an authenticator app. Once enabled, `/dashboard` and all admin routes require `aal2` verification.
