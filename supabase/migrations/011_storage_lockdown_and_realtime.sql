-- 011_storage_lockdown_and_realtime.sql — Remove broad storage.objects SELECT policies (prevent bucket listing by anon/customers) and ensure no private/customer tables are in supabase_realtime

-- 1. Remove broad SELECT policies on storage.objects; public buckets (public = true) still serve public URLs
drop policy if exists "property_photos_public_read" on storage.objects;
drop policy if exists "brand_public_read" on storage.objects;

drop policy if exists "storage_admin_select" on storage.objects;
create policy "storage_admin_select"
  on storage.objects for select
  using (bucket_id in ('property-photos', 'brand') and public.is_admin());

-- 2. Ensure no private or customer-sensitive table is in the supabase_realtime publication
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    for t in
      select tablename
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename in (
          'enquiry_admin_data',
          'property_private_location',
          'property_private_details',
          'price_history',
          'enquiries',
          'customer_profiles'
        )
    loop
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end loop;
  end if;
end $$;

