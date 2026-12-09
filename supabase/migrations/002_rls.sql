-- 002_rls.sql — Row Level Security policies for all tables

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.properties enable row level security;
alter table public.property_images enable row level security;
alter table public.enquiries enable row level security;
alter table public.saved_properties enable row level security;
alter table public.business_settings enable row level security;

-- profiles: users read own row, admin reads all
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

-- customer_profiles: user reads, inserts, updates own row only
drop policy if exists "customer_profiles_select_own" on public.customer_profiles;
create policy "customer_profiles_select_own"
  on public.customer_profiles for select
  using (auth.uid() = id);

drop policy if exists "customer_profiles_insert_own" on public.customer_profiles;
create policy "customer_profiles_insert_own"
  on public.customer_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "customer_profiles_update_own" on public.customer_profiles;
create policy "customer_profiles_update_own"
  on public.customer_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- properties: public reads only published rows; only admin writes
drop policy if exists "properties_select_published_or_admin" on public.properties;
create policy "properties_select_published_or_admin"
  on public.properties for select
  using (is_published = true or public.is_admin());

drop policy if exists "properties_admin_insert" on public.properties;
create policy "properties_admin_insert"
  on public.properties for insert
  with check (public.is_admin());

drop policy if exists "properties_admin_update" on public.properties;
create policy "properties_admin_update"
  on public.properties for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "properties_admin_delete" on public.properties;
create policy "properties_admin_delete"
  on public.properties for delete
  using (public.is_admin());

-- property_images: public reads images of published properties; only admin writes
drop policy if exists "property_images_select_published_or_admin" on public.property_images;
create policy "property_images_select_published_or_admin"
  on public.property_images for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.properties p
      where p.id = property_images.property_id and p.is_published = true
    )
  );

drop policy if exists "property_images_admin_all" on public.property_images;
create policy "property_images_admin_all"
  on public.property_images for all
  using (public.is_admin())
  with check (public.is_admin());

-- saved_properties: user reads, inserts, deletes own rows only
drop policy if exists "saved_properties_select_own" on public.saved_properties;
create policy "saved_properties_select_own"
  on public.saved_properties for select
  using (auth.uid() = user_id);

drop policy if exists "saved_properties_insert_own" on public.saved_properties;
create policy "saved_properties_insert_own"
  on public.saved_properties for insert
  with check (auth.uid() = user_id);

drop policy if exists "saved_properties_delete_own" on public.saved_properties;
create policy "saved_properties_delete_own"
  on public.saved_properties for delete
  using (auth.uid() = user_id);

-- enquiries: logged-in user inserts with own user_id and reads own only; admin reads all & updates
drop policy if exists "enquiries_insert_own" on public.enquiries;
create policy "enquiries_insert_own"
  on public.enquiries for insert
  with check (auth.uid() = user_id);

drop policy if exists "enquiries_select_own_or_admin" on public.enquiries;
create policy "enquiries_select_own_or_admin"
  on public.enquiries for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "enquiries_admin_update" on public.enquiries;
create policy "enquiries_admin_update"
  on public.enquiries for update
  using (public.is_admin())
  with check (public.is_admin());

-- Customer-safe view that never exposes internal_notes
create or replace view public.customer_enquiries
with (security_invoker = true) as
select
  id,
  user_id,
  property_id,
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

-- business_settings: public read, admin write
drop policy if exists "business_settings_public_read" on public.business_settings;
create policy "business_settings_public_read"
  on public.business_settings for select
  using (true);

drop policy if exists "business_settings_admin_write" on public.business_settings;
create policy "business_settings_admin_write"
  on public.business_settings for all
  using (public.is_admin())
  with check (public.is_admin());

