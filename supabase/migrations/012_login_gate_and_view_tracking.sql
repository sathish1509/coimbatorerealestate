-- 012_login_gate_and_view_tracking.sql — Public property_cards view, authenticated-only base properties/property_images, property_views tracking, and 18-month cleanup

-- 1. Public card-only view for published properties (readable by anon & authenticated)
create or replace view public.property_cards as
select
  p.id,
  p.title,
  p.slug,
  p.location,
  p.landmark,
  p.land_area,
  p.area_unit,
  p.price_per_unit,
  p.total_price,
  p.property_type,
  p.facing,
  p.approval_type,
  p.status,
  p.is_featured,
  p.is_published,
  p.created_at,
  cover.image_url as cover_image_url,
  cover.thumb_url as cover_thumb_url
from public.properties p
left join lateral (
  select pi.image_url, pi.thumb_url
  from public.property_images pi
  where pi.property_id = p.id
  order by pi.display_order asc, pi.created_at asc
  limit 1
) cover on true
where p.is_published = true;

revoke all on public.property_cards from public;
grant select on public.property_cards to anon, authenticated;

-- 2. Restrict base properties & property_images to authenticated (published) and admin (all)
revoke all on public.properties from public, anon;
grant select on public.properties to authenticated;
grant insert, update, delete on public.properties to authenticated;

drop policy if exists "properties_select_published_or_admin" on public.properties;
drop policy if exists "properties_select_authenticated_published_or_admin" on public.properties;
create policy "properties_select_authenticated_published_or_admin"
  on public.properties for select
  using (
    public.is_admin()
    or (auth.role() = 'authenticated' and is_published = true)
  );

revoke all on public.property_images from public, anon;
grant select, insert, update, delete on public.property_images to authenticated;

drop policy if exists "property_images_select_published_or_admin" on public.property_images;
drop policy if exists "property_images_select_authenticated_published_or_admin" on public.property_images;
create policy "property_images_select_authenticated_published_or_admin"
  on public.property_images for select
  using (
    public.is_admin()
    or (
      auth.role() = 'authenticated'
      and exists (
        select 1 from public.properties p
        where p.id = property_images.property_id and p.is_published = true
      )
    )
  );

-- 3. Property view tracking table (admin-read only, insert ONLY via record_property_view RPC)
create table if not exists public.property_views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  source text check (source is null or source in ('list', 'whatsapp_link', 'saved'))
);

create index if not exists idx_property_views_property_viewed
  on public.property_views (property_id, viewed_at desc);
create index if not exists idx_property_views_user_viewed
  on public.property_views (user_id, viewed_at desc);

alter table public.property_views enable row level security;

revoke all on public.property_views from public, anon, authenticated;
grant select on public.property_views to authenticated;

drop policy if exists "property_views_admin_select" on public.property_views;
create policy "property_views_admin_select"
  on public.property_views for select
  using (public.is_admin());

-- 4. Security-definer RPC to record a view for an authenticated user (deduped within 60 minutes)
create or replace function public.record_property_view(
  p_property_id uuid,
  p_source text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_source is not null and p_source not in ('list', 'whatsapp_link', 'saved') then
    raise exception 'Invalid view source';
  end if;

  if not exists (
    select 1 from public.properties
    where id = p_property_id and is_published = true
  ) then
    raise exception 'Property is not published';
  end if;

  if exists (
    select 1 from public.property_views
    where user_id = v_uid
      and property_id = p_property_id
      and viewed_at > now() - interval '60 minutes'
  ) then
    return false;
  end if;

  insert into public.property_views (user_id, property_id, source, viewed_at)
  values (v_uid, p_property_id, p_source, now());

  return true;
end;
$$;

revoke all on function public.record_property_view(uuid, text) from public, anon;
grant execute on function public.record_property_view(uuid, text) to authenticated;

-- 5. Scheduled 18-month retention cleanup function (also addable to pg_cron or tools/cleanup-views.js)
create or replace function public.cleanup_old_property_views()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int;
begin
  delete from public.property_views
  where viewed_at < now() - interval '18 months';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_old_property_views() from public, anon, authenticated;

-- Ensure property_views is NOT in supabase_realtime
do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'property_views'
  ) then
    alter publication supabase_realtime drop table public.property_views;
  end if;
end $$;

-- 6. Admin-only RPC returning property_views with viewer name, phone, and saved status
create or replace function public.admin_get_land_views_report()
returns table (
  id uuid,
  user_id uuid,
  property_id uuid,
  viewed_at timestamptz,
  source text,
  viewer_name text,
  viewer_phone text,
  is_saved boolean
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
    pv.id,
    pv.user_id,
    pv.property_id,
    pv.viewed_at,
    pv.source,
    coalesce(nullif(cp.name, ''), 'Customer') as viewer_name,
    coalesce(cp.phone, '') as viewer_phone,
    exists (
      select 1 from public.saved_properties sp
      where sp.user_id = pv.user_id and sp.property_id = pv.property_id
    ) as is_saved
  from public.property_views pv
  left join public.customer_profiles cp on cp.id = pv.user_id
  order by pv.viewed_at desc;
end;
$$;

revoke all on function public.admin_get_land_views_report() from public, anon;
grant execute on function public.admin_get_land_views_report() to authenticated;
