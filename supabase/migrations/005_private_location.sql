-- 005_private_location.sql — Move exact coordinates & map links to admin-only table + add landmark & location_request enquiries

-- 1. Add public landmark column to properties
alter table public.properties
  add column if not exists landmark text;

-- 2. Create admin-only property_private_location table
create table if not exists public.property_private_location (
  property_id uuid primary key references public.properties(id) on delete cascade,
  latitude text,
  longitude text,
  map_link text,
  map_embed_url text,
  updated_at timestamptz not null default now()
);

-- 3. Migrate existing coordinates from properties into property_private_location
insert into public.property_private_location (property_id, latitude, longitude, map_embed_url)
select id, latitude, longitude, map_embed_url
from public.properties
where latitude is not null or longitude is not null or coalesce(map_embed_url, '') <> ''
on conflict (property_id) do nothing;

-- 4. Drop exact location columns from publicly readable properties table
alter table public.properties
  drop column if exists latitude,
  drop column if exists longitude,
  drop column if exists map_embed_url;

-- 5. RLS on property_private_location: ONLY admin can select, insert, update, delete
alter table public.property_private_location enable row level security;

drop policy if exists "property_private_location_admin_only" on public.property_private_location;
create policy "property_private_location_admin_only"
  on public.property_private_location for all
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Add enquiry_type to enquiries + unique constraint for 1 location_request per customer per property
alter table public.enquiries
  add column if not exists enquiry_type text not null default 'general'
  check (enquiry_type in ('general', 'location_request'));

create unique index if not exists enquiries_unique_location_request
  on public.enquiries (user_id, property_id)
  where enquiry_type = 'location_request' and user_id is not null and property_id is not null;

-- 7. Update customer_enquiries view to expose enquiry_type (never internal_notes)
drop view if exists public.customer_enquiries;
create or replace view public.customer_enquiries
with (security_invoker = true) as
select
  id,
  user_id,
  property_id,
  enquiry_type,
  purpose,
  customer_name,
  phone,
  email,
  message,
  budget,
  sell_location,
  sell_area,
  sell_expected_price,
  status,
  visit_date,
  visit_time,
  created_at
from public.enquiries
where user_id = auth.uid();

