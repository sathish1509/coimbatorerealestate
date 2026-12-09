-- 014_anonymise_and_customer_paging.sql — Complete anonymisation in admin_anonymise_customer & delete_own_account, single last-activity helper, and SQL-level filtering/pagination in admin_list_customers

-- 1. Single definition of customer "last activity"
create or replace function public.compute_customer_last_activity(
  p_joined timestamptz,
  p_last_enq timestamptz,
  p_last_saved timestamptz,
  p_last_view timestamptz
)
returns timestamptz
language sql
immutable
set search_path = public
as $$
  select greatest(
    p_joined,
    coalesce(p_last_enq, p_joined),
    coalesce(p_last_saved, p_joined),
    coalesce(p_last_view, p_joined)
  );
$$;

-- 2. Complete anonymise/delete helper used by both admin_anonymise_customer and delete_own_account
create or replace function public.perform_customer_anonymise_and_delete(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Clear private admin notes on that user's enquiries
  update public.enquiry_admin_data
  set internal_notes = null
  where enquiry_id in (
    select id from public.enquiries where user_id = p_user_id
  );

  -- Anonymise enquiry rows and detach user_id (keeping rows for business records)
  update public.enquiries
  set
    user_id = null,
    customer_name = 'Deleted customer',
    phone = 'Deleted customer',
    email = null,
    message = null,
    sell_location = null,
    sell_area = null,
    sell_expected_price = null,
    budget = null
  where user_id = p_user_id;

  -- Delete all other user-linked rows
  delete from public.property_views where user_id = p_user_id;
  delete from public.saved_properties where user_id = p_user_id;
  delete from public.customer_admin_data where user_id = p_user_id;
  delete from public.customer_profiles where id = p_user_id;
  delete from public.profiles where id = p_user_id;

  -- Delete auth.users login row (removes phone number & auth credentials)
  delete from auth.users where id = p_user_id;
end;
$$;

revoke all on function public.perform_customer_anonymise_and_delete(uuid) from public, anon, authenticated;

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  perform public.perform_customer_anonymise_and_delete(auth.uid());
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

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
  perform public.perform_customer_anonymise_and_delete(p_user_id);
end;
$$;

revoke all on function public.admin_anonymise_customer(uuid) from public, anon;
grant execute on function public.admin_anonymise_customer(uuid) to authenticated;

-- 3. SQL-filtered & paginated admin_list_customers
drop function if exists public.admin_list_customers();

create or replace function public.admin_list_customers(
  p_search text default null,
  p_purpose text default null,
  p_tag text default null,
  p_has_open_enquiry boolean default false,
  p_no_enquiry boolean default false,
  p_follow_up_due boolean default false,
  p_sort text default 'last_activity',
  p_limit int default 20,
  p_offset int default 0
)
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
  last_activity_at timestamptz,
  total_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_search text := nullif(trim(coalesce(p_search, '')), '');
  v_limit int := greatest(1, least(coalesce(p_limit, 20), 100));
  v_offset int := greatest(0, coalesce(p_offset, 0));
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
  with base as (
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
      public.compute_customer_last_activity(
        cp.created_at,
        enq.last_enq_at,
        sp.last_saved_at,
        pv.last_view_at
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
  ),
  filtered as (
    select *
    from base b
    where (v_search is null or b.name ilike '%' || v_search || '%' or b.phone ilike '%' || v_search || '%')
      and (p_purpose is null or p_purpose = 'all' or b.purpose = p_purpose)
      and (p_tag is null or p_tag = 'all' or b.tag = p_tag)
      and (not coalesce(p_has_open_enquiry, false) or b.open_enquiries_count > 0)
      and (not coalesce(p_no_enquiry, false) or b.enquiries_count = 0)
      and (not coalesce(p_follow_up_due, false) or (b.next_follow_up_date is not null and b.next_follow_up_date <= current_date))
  )
  select
    f.*,
    count(*) over() as total_count
  from filtered f
  order by
    case when p_sort = 'joined' then f.created_at else f.last_activity_at end desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke all on function public.admin_list_customers(text, text, text, boolean, boolean, boolean, text, int, int) from public, anon;
grant execute on function public.admin_list_customers(text, text, text, boolean, boolean, boolean, text, int, int) to authenticated;

-- Re-affirm grants on admin_get_customer_saved
revoke all on function public.admin_get_customer_saved(uuid) from public, anon;
grant execute on function public.admin_get_customer_saved(uuid) to authenticated;

