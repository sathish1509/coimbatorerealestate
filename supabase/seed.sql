-- supabase/seed.sql — Idempotent demonstration seed data for Coimbatore Real Estate.
-- Contains:
--   1. Default single-row business_settings (id = 1)
--   2. Exactly two clearly labelled demonstration properties (no real addresses, no verification claims)
--   3. One placeholder image row per demo property (/brand/og-image.png) so the publish guard passes
--      and public.property_cards returns both listings.
-- Does NOT insert dummy users, customer enquiries, private owner details, or private coordinates.
-- Remove or replace demonstration records before production launch.

-- 1. Default business_settings row (id = 1)
insert into public.business_settings (
  id, business_name, tagline, logo_url, phone, whatsapp, email, address, opening_hours, about_story, about_photo_url
) values (
  1,
  'Coimbatore Real Estate',
  'COIMBATORE · LAND LISTINGS',
  '/brand/logo.png',
  '+91 98422 00000',
  '919842200000',
  'hello@coimbatorealestate.example',
  'Coimbatore, Tamil Nadu',
  'Mon – Sun · 9:00 AM – 7:00 PM',
  'Demonstration business profile. Replace with verified business details before go-live.',
  ''
) on conflict (id) do nothing;

-- 2. Insert exactly two demonstration properties (draft first so property_images can satisfy the publish guard)
insert into public.properties (
  id, title, slug, description, location, landmark, district, pincode,
  land_area, area_unit, price_per_unit, property_type,
  facing, road_access, road_width_ft, is_corner_plot, plot_dimensions,
  approval_type, water_status, electricity_status, nearby_facilities,
  price_negotiable, extra_costs_note, is_featured,
  documents_verified, documents_verified_on, patta_available, ec_checked,
  status, is_published
) values
(
  '00000000-0000-4000-8000-000000000001',
  'Demo Residential Plot — Saravanampatti',
  'demo-residential-plot-saravanampatti',
  'Demonstration listing only. 5 cent east-facing residential plot in Saravanampatti, Coimbatore. No real street address or document verification is claimed.',
  'Saravanampatti, Coimbatore',
  null,
  'Coimbatore',
  null,
  5, 'cent', 500000, 'Residential',
  'east', false, null, false, '',
  'not_sure', 'not_checked', 'not_checked', array[]::text[],
  false, 'Demonstration listing — replace before go-live.', false,
  false, null, false, false,
  'available', false
),
(
  '00000000-0000-4000-8000-000000000002',
  'Demo Agricultural Land — Pollachi',
  'demo-agricultural-land-pollachi',
  'Demonstration listing only. 1 acre south-facing agricultural land in Pollachi, Coimbatore. No real street address or document verification is claimed.',
  'Pollachi, Coimbatore',
  null,
  'Coimbatore',
  null,
  1, 'acre', 3500000, 'Agricultural',
  'south', false, null, false, '',
  'not_sure', 'not_checked', 'not_checked', array[]::text[],
  false, 'Demonstration listing — replace before go-live.', false,
  false, null, false, false,
  'available', false
)
on conflict (id) do nothing;

-- 3. Placeholder image rows (required by trg_properties_publish_guard before setting is_published = true)
insert into public.property_images (
  id, property_id, image_url, thumb_url, display_order
) values
(
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000001',
  '/brand/og-image.png',
  '/brand/og-image.png',
  0
),
(
  '00000000-0000-4000-8000-000000000102',
  '00000000-0000-4000-8000-000000000002',
  '/brand/og-image.png',
  '/brand/og-image.png',
  0
)
on conflict (id) do nothing;

-- 4. Publish the two demonstration properties so public.property_cards returns them
update public.properties
set is_published = true
where id in (
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002'
)
and is_published = false;
