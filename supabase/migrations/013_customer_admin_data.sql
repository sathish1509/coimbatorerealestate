-- 013_customer_admin_data.sql — Admin-only customer_admin_data table, admin customer list/detail RPCs, and admin_anonymise_customer RPC

-- 1. Create admin-only customer_admin_data table
create table if not exists public.customer_admin_data (
  user_id uuid primary key references public.customer_profiles(id) on delete cascade,
  tag text not null default 'none' check (tag in ('hot', 'warm', 'cold', 'none')),
  notes text,
  next_follow_up_date date,
  updated_at timestamptz not null default now()
);

alter table public.customer_admin_data enable row level security;

revoke all on public.customer_admin_data from public, anon, authenticated;
grant select, insert, update, delete on public.customer_admin_data to authenticated;

drop policy if exists "customer_admin_data_admin_only" on public.customer_admin_data;
create policy "customer_admin_data_admin_only"
  on public.customer_admin_data for all
  using (public.is_admin())
  with check (public.is_admin());

-- Ensure customer_admin_data is NOT in supabase_realtime
do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'customer_admin_data'
  ) then
    alter publication supabase_realtime drop table public.customer_admin_data;
  end if;
end $$;

-- 2. Admin-only RPC to list customers with counts, last activity, and customer_admin_data
create or replace function public.admin_list_customers()
returns table (
  id uuid,
  name text,
  phone text,
  email text,
  purpose text,
  created_at timestamptz,
  tag text,
  notes text,
  next_follow_up_date date,
  enquiries_count bigint,
  open_enquiries_count bigint,
  saved_count bigint,
  last_activity_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
  select
    cp.id,
    cp.name,
    cp.phone,
    cp.email,
    cp.purpose,
    cp.created_at,
    coalesce(cad.tag, 'none') as tag,
    cad.notes,
    cad.next_follow_up_date,
    coalesce(enq.total_cnt, 0) as enquiries_count,
    coalesce(enq.open_cnt, 0) as open_enquiries_count,
    coalesce(sp.saved_cnt, 0) as saved_count,
    greatest(
      cp.created_at,
      coalesce(enq.last_enq_at, cp.created_at),
      coalesce(sp.last_saved_at, cp.created_at),
      coalesce(pv.last_view_at, cp.created_at)
    ) as last_activity_at
  from public.customer_profiles cp
  left join public.customer_admin_data cad on cad.user_id = cp.id
  left join (
    select
      e.user_id,
      count(*) as total_cnt,
      count(*) filter (where e.status not in ('Closed', 'Rejected', 'Listed')) as open_cnt,
      max(e.created_at) as last_enq_at
    from public.enquiries e
    where e.user_id is not null
    group by e.user_id
  ) enq on enq.user_id = cp.id
  left join (
    select
      s.user_id,
      count(*) as saved_cnt,
      max(s.created_at) as last_saved_at
    from public.saved_properties s
    group by s.user_id
  ) sp on sp.user_id = cp.id
  left join (
    select
      v.user_id,
      max(v.viewed_at) as last_view_at
    from public.property_views v
    group by v.user_id
  ) pv on pv.user_id = cp.id
  order by last_activity_at desc;
end;
$$;

revoke all on function public.admin_list_customers() from public, anon;
grant execute on function public.admin_list_customers() to authenticated;

-- 3. Admin-only RPC to fetch a customer's saved property IDs & timestamps
create or replace function public.admin_get_customer_saved(p_user_id uuid)
returns table (
  property_id uuid,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
  select s.property_id, s.created_at
  from public.saved_properties s
  where s.user_id = p_user_id
  order by s.created_at desc;
end;
$$;

revoke all on function public.admin_get_customer_saved(uuid) from public, anon;
grant execute on function public.admin_get_customer_saved(uuid) to authenticated;

-- 4. Admin-only RPC to delete/anonymise a customer while preserving enquiry rows for records
create or replace function public.admin_anonymise_customer(p_user_id uuid)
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
    customer_name = 'Deleted customer',
    phone = '',
    email = null
  where user_id = p_user_id;

  delete from public.saved_properties where user_id = p_user_id;
  delete from public.customer_admin_data where user_id = p_user_id;
  delete from public.customer_profiles where id = p_user_id;
  delete from auth.users where id = p_user_id;
end;
$$;

revoke all on function public.admin_anonymise_customer(uuid) from public, anon;
grant execute on function public.admin_anonymise_customer(uuid) to authenticated;

