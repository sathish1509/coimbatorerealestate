-- 001_schema.sql — Core tables, computed triggers, and auth profile trigger
create extension if not exists "pgcrypto";

-- 1. profiles (role lookup for admin vs customer)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

-- 2. customer_profiles (phone-first customer details)
create table if not exists public.customer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  phone text not null unique,
  email text,
  purpose text not null default 'buy' check (purpose in ('buy', 'sell')),
  created_at timestamptz not null default now()
);

-- 3. properties
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  location text not null,
  land_area numeric not null check (land_area > 0),
  area_unit text not null default 'cent' check (area_unit in ('cent', 'acre', 'sqft')),
  price_per_unit numeric not null check (price_per_unit >= 0),
  total_price numeric not null default 0,
  property_type text not null default 'Residential' check (property_type in ('Residential', 'Agricultural', 'Commercial')),
  road_access text not null default '',
  latitude text,
  longitude text,
  map_embed_url text,
  video_url text,
  status text not null default 'Available' check (status in ('Available', 'Sold')),
  is_published boolean not null default false,
  source_enquiry_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. property_images
create table if not exists public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  image_url text not null,
  thumb_url text not null,
  display_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 5. enquiries
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  purpose text not null check (purpose in ('buy', 'sell')),
  customer_name text not null,
  phone text not null,
  email text,
  message text,
  budget text,
  sell_location text,
  sell_area text,
  sell_expected_price text,
  status text not null default 'New',
  visit_date date,
  visit_time text,
  next_follow_up_date date,
  internal_notes text,
  created_at timestamptz not null default now()
);

-- Add FK from properties.source_enquiry_id -> enquiries.id
alter table public.properties
  drop constraint if exists properties_source_enquiry_id_fkey;
alter table public.properties
  add constraint properties_source_enquiry_id_fkey
  foreign key (source_enquiry_id) references public.enquiries(id) on delete set null;

-- 6. saved_properties
create table if not exists public.saved_properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, property_id)
);

-- 7. business_settings (single-row config editable from Admin -> Settings)
create table if not exists public.business_settings (
  id int primary key default 1 check (id = 1),
  business_name text not null,
  tagline text not null default '',
  logo_url text not null default '',
  phone text not null,
  whatsapp text not null,
  email text not null default '',
  address text not null default '',
  opening_hours text not null default '',
  about_story text not null default '',
  about_photo_url text not null default '',
  updated_at timestamptz not null default now()
);

-- Triggers: compute total_price & updated_at on properties
create or replace function public.compute_property_fields()
returns trigger
language plpgsql
as $$
begin
  new.total_price := coalesce(new.land_area, 0) * coalesce(new.price_per_unit, 0);
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_properties_compute on public.properties;
create trigger trg_properties_compute
  before insert or update on public.properties
  for each row execute function public.compute_property_fields();

-- Trigger: auto-create profiles (+ customer_profiles when phone is present) on auth.users insert
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'customer')
  on conflict (id) do nothing;

  if coalesce(new.phone, '') <> '' then
    insert into public.customer_profiles (id, name, phone, email, purpose)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'name', ''),
      new.phone,
      nullif(coalesce(new.email, ''), ''),
      case when new.raw_user_meta_data->>'purpose' = 'sell' then 'sell' else 'buy' end
    )
    on conflict (id) do update set phone = excluded.phone;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RPC: self-service customer account deletion
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;

