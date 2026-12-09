# Supabase Migrations

Run the SQL files in `supabase/migrations/` **in exact numerical order** in **Supabase Dashboard → SQL Editor** (or via `npm run migrate` from the repo root using `tools/.env`):

1. `001_schema.sql` — Tables (`profiles`, `customer_profiles`, `properties`, `property_images`, `enquiries`, `saved_properties`, `business_settings`), computed `total_price` trigger, `handle_new_user()` trigger, and `delete_own_account()` RPC.
2. `002_rls.sql` — Enables RLS on every table, creates `is_admin()`, applies strict row-level policies, and creates `customer_enquiries` view (omits `internal_notes`).
3. `003_storage.sql` — Creates the `property-photos` bucket (public read, admin-only upload and delete).
4. `004_seed.sql` — Optional dummy Coimbatore listings and `business_settings` row (`// DUMMY:` data for testing).
5. `005_private_location.sql` — Moves `latitude`, `longitude`, `map_link`, `map_embed_url` into admin-only `property_private_location`, adds `properties.landmark`, and adds `enquiries.enquiry_type` (`general` / `location_request`).
6. `006_expanded_property_details.sql` — Expands `properties` with district, pincode, facing, boolean `road_access`, road width, corner plot, dimensions, approval type, utilities, nearby facilities, negotiation/extra costs, featured flag, verification fields, new status values (`draft`, `available`, `under_negotiation`, `sold`), publish guard trigger, and creates admin-only `property_private_details`.
7. `007_price_history.sql` — Creates admin-only `price_history` table and automatic `trg_properties_price_history` trigger logging every `price_per_unit` change.
8. `008_storage_indexes_and_brand_bucket.sql` — Adds query indexes, enforces 1 MB / MIME limits on `property-photos`, and creates the `brand` storage bucket (public read, admin-only write).

Optional testing & seed:
- `supabase/seed.sql` — Dummy listings, private coordinates, and settings for local/staging testing (never run against production by default).
- `supabase/tests/rls_and_rules_test.sql` — Transaction-safe RLS & rule test suite for `anon`, `customer`, and `admin` roles.

