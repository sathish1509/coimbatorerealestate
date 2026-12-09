-- 006_expanded_property_details.sql — Expanded public property fields, admin-only property_private_details, status migration, and publish guard

-- 1. Add new public columns to properties
alter table public.properties
  add column if not exists district text not null default '',
  add column if not exists pincode text check (pincode is null or pincode = '' or pincode ~ '^[0-9]{6}$'),
  add column if not exists facing text not null default 'unknown'
    check (facing in ('east', 'west', 'north', 'south', 'north_east', 'north_west', 'south_east', 'south_west', 'unknown')),
  add column if not exists road_width_ft numeric check (road_width_ft is null or road_width_ft > 0),
  add column if not exists is_corner_plot boolean not null default false,
  add column if not exists plot_dimensions text not null default '',
  add column if not exists approval_type text not null default 'not_sure'
    check (approval_type in ('dtcp', 'cmda', 'panchayat', 'unapproved', 'not_sure')),
  add column if not exists water_status text not null default 'not_checked'
    check (water_status in ('not_checked', 'available', 'not_available')),
  add column if not exists electricity_status text not null default 'not_checked'
    check (electricity_status in ('not_checked', 'available', 'not_available')),
  add column if not exists nearby_facilities text[] not null default '{}',
  add column if not exists price_negotiable boolean not null default false,
  add column if not exists extra_costs_note text not null default '',
  add column if not exists is_featured boolean not null default false,
  add column if not exists documents_verified boolean not null default false,
  add column if not exists documents_verified_on date,
  add column if not exists patta_available boolean not null default false,
  add column if not exists ec_checked boolean not null default false,
  add column if not exists rera_number text;

-- Require documents_verified_on when documents_verified is true
alter table public.properties
  drop constraint if exists properties_documents_verified_date_check;
alter table public.properties
  add constraint properties_documents_verified_date_check
  check (not documents_verified or documents_verified_on is not null);

-- 2. Safely convert road_access from text to boolean
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'properties'
      and column_name = 'road_access' and data_type <> 'boolean'
  ) then
    alter table public.properties add column if not exists road_access_bool boolean not null default false;
    update public.properties
      set road_access_bool = (coalesce(trim(road_access), '') <> '' and lower(trim(road_access)) not in ('no', 'false', 'none', '0'));
    alter table public.properties drop column road_access;
    alter table public.properties rename column road_access_bool to road_access;
  elsif not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'properties' and column_name = 'road_access'
  ) then
    alter table public.properties add column road_access boolean not null default false;
  end if;
end $$;

-- 3. Migrate status values safely: Available -> available, Sold -> sold, others -> draft
do $$
declare
  c_name text;
begin
  for c_name in
    select conname from pg_constraint
    where conrelid = 'public.properties'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.properties drop constraint if exists %I', c_name);
  end loop;
end $$;

update public.properties
set status = case
  when lower(trim(status)) = 'available' then 'available'
  when lower(trim(status)) = 'under_negotiation' then 'under_negotiation'
  when lower(trim(status)) = 'sold' then 'sold'
  else 'draft'
end;

alter table public.properties
  alter column status set default 'draft';

alter table public.properties
  add constraint properties_status_check
  check (status in ('draft', 'available', 'under_negotiation', 'sold'));

-- 4. Publish completeness check (scalar fields + at least one photo via trigger)
alter table public.properties
  drop constraint if exists properties_publish_fields_check;
alter table public.properties
  add constraint properties_publish_fields_check
  check (
    not is_published or (
      coalesce(trim(title), '') <> ''
      and coalesce(trim(location), '') <> ''
      and land_area > 0
      and price_per_unit > 0
      and coalesce(trim(property_type), '') <> ''
    )
  );

create or replace function public.enforce_property_publish_requirements()
returns trigger
language plpgsql
as $$
begin
  if new.is_published then
    if coalesce(trim(new.title), '') = ''
       or coalesce(trim(new.location), '') = ''
       or coalesce(new.land_area, 0) <= 0
       or coalesce(new.price_per_unit, 0) <= 0
       or coalesce(trim(new.property_type), '') = '' then
      raise exception 'Cannot publish property without title, location, positive land_area, positive price_per_unit, and property_type.';
    end if;

    if not exists (
      select 1 from public.property_images where property_id = new.id
    ) then
      raise exception 'Cannot publish property without at least one photo.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_properties_publish_guard on public.properties;
create trigger trg_properties_publish_guard
  before insert or update on public.properties
  for each row execute function public.enforce_property_publish_requirements();

-- 5. Create admin-only property_private_details table
create table if not exists public.property_private_details (
  property_id uuid primary key references public.properties(id) on delete cascade,
  owner_name text,
  owner_phone text,
  survey_number text,
  subdivision text,
  commission_terms text,
  min_acceptable_price numeric,
  internal_notes text,
  sold_date date,
  final_price numeric,
  updated_at timestamptz not null default now()
);

alter table public.property_private_details enable row level security;

drop policy if exists "property_private_details_admin_only" on public.property_private_details;
create policy "property_private_details_admin_only"
  on public.property_private_details for all
  using (public.is_admin())
  with check (public.is_admin());

