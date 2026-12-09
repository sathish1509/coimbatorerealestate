-- 010_phone_status_and_grants.sql — Single enquiry status spelling ('New'), E.164 phone normalisation from auth.users, narrow enquiry GRANTs + admin_update_enquiry RPC, and delete_own_account grant lockdown

-- 1. Single status spelling everywhere on enquiries ('New' and allowed workflow statuses)
update public.enquiries
set status = 'New'
where lower(trim(status)) = 'new' and status <> 'New';

do $$
declare
  c_name text;
begin
  for c_name in
    select conname from pg_constraint
    where conrelid = 'public.enquiries'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.enquiries drop constraint if exists %I', c_name);
  end loop;
end $$;

alter table public.enquiries
  alter column status set default 'New';

alter table public.enquiries
  add constraint enquiries_status_check
  check (
    status in (
      'New',
      'Contacted',
      'Location shared',
      'Interested',
      'Closed',
      'Visit scheduled',
      'Visited',
      'Documents verified',
      'Listed',
      'Rejected'
    )
  );

drop policy if exists "enquiries_insert_own" on public.enquiries;
create policy "enquiries_insert_own"
  on public.enquiries for insert
  with check (
    auth.uid() = user_id
    and status = 'New'
    and visit_date is null
    and visit_time is null
  );

-- 2. Single E.164 phone normalisation helper (adds leading '+' to auth.users.phone like '919876543210')
create or replace function public.normalize_e164_phone(raw text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  digits text;
begin
  digits := regexp_replace(coalesce(raw, ''), '\D', '', 'g');
  if digits = '' then
    return null;
  end if;
  if length(digits) = 10 and digits ~ '^[6-9][0-9]{9}$' then
    return '+91' || digits;
  end if;
  return '+' || digits;
end;
$$;

-- Normalize any existing stored phones
update public.customer_profiles
set phone = public.normalize_e164_phone(phone)
where phone is not null and phone <> public.normalize_e164_phone(phone);

update public.enquiries
set phone = public.normalize_e164_phone(phone)
where phone is not null and phone <> public.normalize_e164_phone(phone);

-- Update handle_new_user() to store normalised E.164 phone
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text;
begin
  insert into public.profiles (id, role)
  values (new.id, 'customer')
  on conflict (id) do nothing;

  v_phone := public.normalize_e164_phone(new.phone);
  if v_phone is not null then
    insert into public.customer_profiles (id, name, phone, email, purpose)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'name', ''),
      v_phone,
      nullif(coalesce(new.email, ''), ''),
      case when new.raw_user_meta_data->>'purpose' = 'sell' then 'sell' else 'buy' end
    )
    on conflict (id) do update set phone = excluded.phone;
  end if;

  return new;
end;
$$;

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
    select public.normalize_e164_phone(phone) into v_auth_phone
    from auth.users
    where id = auth.uid();

    if tg_op = 'UPDATE' and new.phone is distinct from old.phone then
      raise exception 'Phone number cannot be modified directly.';
    end if;
    if v_auth_phone is not null then
      new.phone := v_auth_phone;
    end if;
  else
    new.phone := coalesce(public.normalize_e164_phone(new.phone), new.phone);
  end if;
  return new;
end;
$$;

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
    select public.normalize_e164_phone(phone) into v_auth_phone
    from auth.users
    where id = auth.uid();

    if v_auth_phone is not null then
      new.phone := v_auth_phone;
    end if;
  else
    new.phone := coalesce(public.normalize_e164_phone(new.phone), new.phone);
  end if;
  return new;
end;
$$;

-- 3. Narrow enquiries GRANTs: authenticated gets SELECT and INSERT only (no UPDATE or DELETE)
revoke all on public.enquiries from public, anon, authenticated;
grant select, insert on public.enquiries to authenticated;

-- Admin updates enquiries through is_admin()-guarded RPC
create or replace function public.admin_update_enquiry(
  p_id uuid,
  p_status text default null,
  p_visit_date date default null,
  p_clear_visit_date boolean default false,
  p_visit_time text default null,
  p_clear_visit_time boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  update public.enquiries
  set
    status = coalesce(p_status, status),
    visit_date = case when p_clear_visit_date then null else coalesce(p_visit_date, visit_date) end,
    visit_time = case when p_clear_visit_time then null else coalesce(p_visit_time, visit_time) end
  where id = p_id;
end;
$$;

revoke all on function public.admin_update_enquiry(uuid, text, date, boolean, text, boolean) from public, anon;
grant execute on function public.admin_update_enquiry(uuid, text, date, boolean, text, boolean) to authenticated;

-- 4. Lock down delete_own_account execute privileges explicitly
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

