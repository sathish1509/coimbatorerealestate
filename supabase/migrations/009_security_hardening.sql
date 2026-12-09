-- 009_security_hardening.sql — Split enquiry_admin_data, harden enquiries/phone triggers, auto-unpublish on last photo delete, and lock down SECURITY DEFINER functions

-- 1. Create admin-only enquiry_admin_data table
create table if not exists public.enquiry_admin_data (
  enquiry_id uuid primary key references public.enquiries(id) on delete cascade,
  internal_notes text,
  next_follow_up_date date,
  updated_at timestamptz not null default now()
);

-- Migrate existing internal_notes and next_follow_up_date from enquiries (if columns exist)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'enquiries' and column_name = 'internal_notes'
  ) then
    insert into public.enquiry_admin_data (enquiry_id, internal_notes, next_follow_up_date)
    select id, internal_notes, next_follow_up_date
    from public.enquiries
    where internal_notes is not null or next_follow_up_date is not null
    on conflict (enquiry_id) do nothing;
  end if;
end $$;

-- Recreate customer_enquiries view cleanly before altering enquiries columns
drop view if exists public.customer_enquiries;

alter table public.enquiries
  drop column if exists internal_notes,
  drop column if exists next_follow_up_date;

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

revoke all on public.customer_enquiries from public, anon;
grant select on public.customer_enquiries to authenticated;

-- 2. RLS & privileges on enquiry_admin_data (admin only)
alter table public.enquiry_admin_data enable row level security;

revoke all on public.enquiry_admin_data from public, anon, authenticated;
grant select, insert, update, delete on public.enquiry_admin_data to authenticated;

drop policy if exists "enquiry_admin_data_admin_only" on public.enquiry_admin_data;
create policy "enquiry_admin_data_admin_only"
  on public.enquiry_admin_data for all
  using (public.is_admin())
  with check (public.is_admin());

-- 3. Harden enquiries privileges & insert policy
revoke all on public.enquiries from public, anon, authenticated;
grant select, insert, update, delete on public.enquiries to authenticated;

drop policy if exists "enquiries_insert_own" on public.enquiries;
create policy "enquiries_insert_own"
  on public.enquiries for insert
  with check (
    auth.uid() = user_id
    and status in ('New', 'new')
    and visit_date is null
    and visit_time is null
  );

-- 4. Enforce verified phone from auth.users.phone on customer_profiles & enquiries
create or replace function public.sync_customer_profile_phone()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth_phone text;
begin
  if auth.uid() is not null and not public.is_admin() then
    select phone into v_auth_phone from auth.users where id = auth.uid();
    if tg_op = 'UPDATE' and new.phone is distinct from old.phone then
      raise exception 'Phone number cannot be modified directly.';
    end if;
    if coalesce(v_auth_phone, '') <> '' then
      new.phone := v_auth_phone;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_customer_profiles_phone_guard on public.customer_profiles;
create trigger trg_customer_profiles_phone_guard
  before insert or update on public.customer_profiles
  for each row execute function public.sync_customer_profile_phone();

create or replace function public.enforce_enquiry_verified_phone()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth_phone text;
begin
  if auth.uid() is not null and not public.is_admin() then
    select phone into v_auth_phone from auth.users where id = auth.uid();
    if coalesce(v_auth_phone, '') <> '' then
      new.phone := v_auth_phone;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enquiries_phone_guard on public.enquiries;
create trigger trg_enquiries_phone_guard
  before insert on public.enquiries
  for each row execute function public.enforce_enquiry_verified_phone();

-- 5. Auto-unpublish property if its last photo is deleted
create or replace function public.handle_property_image_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.property_images where property_id = old.property_id
  ) then
    update public.properties
    set is_published = false
    where id = old.property_id and is_published = true;
  end if;
  return old;
end;
$$;

drop trigger if exists trg_property_images_auto_unpublish on public.property_images;
create trigger trg_property_images_auto_unpublish
  after delete on public.property_images
  for each row execute function public.handle_property_image_delete();

-- 6. Lock down function search_path and execute privileges
alter function public.compute_property_fields() set search_path = public;
alter function public.enforce_property_publish_requirements() set search_path = public;
alter function public.is_admin() set search_path = public;
alter function public.handle_new_user() set search_path = public;
alter function public.delete_own_account() set search_path = public;
alter function public.log_property_price_change() set search_path = public;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.log_property_price_change() from public, anon, authenticated;
revoke all on function public.sync_customer_profile_phone() from public, anon, authenticated;
revoke all on function public.enforce_enquiry_verified_phone() from public, anon, authenticated;
revoke all on function public.handle_property_image_delete() from public, anon, authenticated;

