# Database Schema & RLS

## Tables
- `profiles (id, role)` — Maps `auth.users.id` to `'customer'` or `'admin'`.
- `customer_profiles (id, name, phone unique, email nullable, purpose, created_at)` — Verified customer details.
- `properties (id, title, slug unique, description, location, landmark, district, pincode, land_area, area_unit, price_per_unit, total_price, property_type, facing, road_access, road_width_ft, is_corner_plot, plot_dimensions, approval_type, water_status, electricity_status, nearby_facilities, price_negotiable, extra_costs_note, is_featured, documents_verified, documents_verified_on, patta_available, ec_checked, rera_number, video_url, status, is_published, source_enquiry_id, created_at, updated_at)` — Publicly readable listing details (place name & optional landmark only). `status` is one of `draft`, `available`, `under_negotiation`, `sold`. `total_price` and `updated_at` are maintained by `compute_property_fields()` trigger, and `enforce_property_publish_requirements()` blocks publishing without required fields and at least one photo.
- `property_private_location (property_id PK, latitude, longitude, map_link, map_embed_url, updated_at)` — **Admin-only** exact coordinates and map links. Never readable by guests or customers.
- `property_private_details (property_id PK, owner_name, owner_phone, survey_number, subdivision, commission_terms, min_acceptable_price, internal_notes, sold_date, final_price, updated_at)` — **Admin-only** owner contact, survey details, commission, minimum acceptable price, internal notes, and sale closure details. Never readable by guests or customers.
- `price_history (id, property_id, old_price_per_unit, new_price_per_unit, changed_by, changed_at)` — **Admin-only** price change audit log populated automatically by `log_property_price_change()` trigger on `properties.price_per_unit` updates.
- `property_images (id, property_id, image_url, thumb_url, display_order)` — Ordered gallery photos & thumbnails (EXIF GPS stripped on upload). Stores storage paths (`full/...`, `thumbs/...`) resolved via `VITE_MEDIA_BASE_URL` or Supabase Storage.
- `enquiries (id, user_id, property_id, enquiry_type, purpose, customer_name, phone, email, message, budget, sell_location, sell_area, sell_expected_price, status, visit_date, visit_time, next_follow_up_date, internal_notes, created_at)` — Buyer & seller leads, plus `enquiry_type = 'location_request'` (unique per `(user_id, property_id)`).
- `saved_properties (id, user_id, property_id, created_at)` — Unique `(user_id, property_id)` shortlist.
- `business_settings (id=1, ...)` — Single-row business & About page settings.

## Storage & Media
- **`property-photos` Storage**: Public read, admin-only upload and delete (`is_admin()`), 1 MB limit, `image/jpeg`, `image/png`, `image/webp`. Deleting a property or replacing photos deletes the corresponding Storage objects via `storageService.js`.
- **`brand` Storage**: Public read, admin-only write (`is_admin()`), 1 MB limit, `image/jpeg`, `image/png`, `image/webp`, `image/svg+xml`.
- **Tests**: Run `supabase/tests/rls_and_rules_test.sql` inside a rolled-back transaction to verify `anon`, `customer`, and `admin` permissions, the publish guard, `price_history` trigger, `location_request` uniqueness, and phone uniqueness.

## Row Level Security (Plain Language)
- **`properties` & `property_images`**: Anyone can read rows where `is_published = true`. Only admins (`is_admin()`) can read drafts or insert/update/delete.
- `customer_admin_data (user_id PK, tag, notes, next_follow_up_date, updated_at)` — **Admin-only** customer tags (`hot`, `warm`, `cold`, `none`), private notes, and follow-up dates. Never readable by guests or customers.
- **"Last activity" definition**: Defined once in SQL (`compute_customer_last_activity`) and once in JS for mock mode ([customerActivity.js](file:///f:/coimbatore-realestate/client/src/lib/customerActivity.js)) as `GREATEST(joined_at, last_enquiry_at, last_saved_at, last_view_at)`.
- **Deletion / Anonymisation**: Both `delete_own_account()` and `admin_anonymise_customer()` call `perform_customer_anonymise_and_delete(uid)`, which deletes `property_views`, `saved_properties`, `customer_admin_data`, `customer_profiles`, `profiles`, and `auth.users` (removing the phone number), clears `enquiry_admin_data.internal_notes`, detaches `enquiries.user_id`, replaces `customer_name`/`phone` with `'Deleted customer'`, and nulls `email`, `message`, `sell_location`, `sell_area`, `sell_expected_price`, and `budget`.
- `property_views (id, user_id, property_id, viewed_at, source)` — **Admin-only** view log. Customers insert exclusively via `record_property_view(property_id, source)` (`SECURITY DEFINER`, deduped within 60 minutes, published properties only). Records older than 18 months are removed by `cleanup_old_property_views()` (run via `pg_cron` or `node tools/cleanup-views.js`).
- `property_cards` (view) — Public card-only projection of published properties + cover image, readable by `anon` and `authenticated`. Base `properties` and `property_images` require `authenticated` (or `is_admin()`).
- **`price_history`**: Only admins (`is_admin()`) can select. Nobody can insert, update, or delete directly; rows are written exclusively by the `SECURITY DEFINER` trigger `trg_properties_price_history`.
- **`customer_profiles`**: Customers can read, insert, and update only their own row (`auth.uid() = id`).
- **`saved_properties`**: Customers can read, insert, and delete only their own rows (`auth.uid() = user_id`).
- **`enquiries`**: Logged-in customers insert with their own `user_id` and read only their own via the `customer_enquiries` view (which excludes `internal_notes`). Admins read all rows and update status, visit, follow-up, and `internal_notes`.
- **`business_settings`**: Public read, admin write.
- **`property-photos` Storage**: Public read, admin-only upload and delete.

