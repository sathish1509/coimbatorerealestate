-- 017_phone_verified_and_updated_at.sql
-- Additive hardening: track phone_verified and updated_at on customer_profiles,
-- synced strictly from auth.users so clients cannot forge verification status.

alter table public.customer_profiles
  add column if not exists phone_verified boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

-- Backfill phone_verified from auth.users.phone_confirmed_at
update public.customer_profiles cp
set phone_verified = (u.phone_confirmed_at is not null)
from auth.users u
where u.id = cp.id
  and cp.phone_verified is distinct from (u.phone_confirmed_at is not null);

-- Update auth.users -> profiles/customer_profiles trigger to record phone_verified
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text;
  v_verified boolean;
begin
  insert into public.profiles (id, role)
  values (new.id, 'customer')
  on conflict (id) do nothing;

  v_phone := public.normalize_e164_phone(new.phone);
  v_verified := (new.phone_confirmed_at is not null);

  if v_phone is not null then
    insert into public.customer_profiles (id, name, phone, phone_verified, email, purpose, updated_at)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'name', ''),
      v_phone,
      v_verified,
      nullif(coalesce(new.email, ''), ''),
      case when new.raw_user_meta_data->>'purpose' = 'sell' then 'sell' else 'buy' end,
      now()
    )
    on conflict (id) do update
      set phone = excluded.phone,
          phone_verified = excluded.phone_verified,
          updated_at = now();
  end if;

  return new;
end;
$$;

-- Guard customer_profiles so non-admin users cannot modify phone or phone_verified directly
create or replace function public.sync_customer_profile_phone()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth_phone text;
  v_auth_verified boolean;
begin
  new.updated_at := now();

  if auth.uid() is not null and not public.is_admin() then
    select public.normalize_e164_phone(phone), (phone_confirmed_at is not null)
      into v_auth_phone, v_auth_verified
    from auth.users
    where id = auth.uid();

    if tg_op = 'UPDATE' then
      if new.phone is distinct from old.phone then
        raise exception 'Phone number cannot be modified directly.';
      end if;
      if new.phone_verified is distinct from old.phone_verified then
        raise exception 'Phone verification status cannot be modified directly.';
      end if;
    end if;

    if v_auth_phone is not null then
      new.phone := v_auth_phone;
    end if;
    new.phone_verified := coalesce(v_auth_verified, false);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_customer_profiles_phone_guard on public.customer_profiles;
create trigger trg_customer_profiles_phone_guard
  before insert or update on public.customer_profiles
  for each row execute function public.sync_customer_profile_phone();

-- Index for quick verification status filtering in admin views
create index if not exists idx_customer_profiles_phone_verified
  on public.customer_profiles (phone_verified);
