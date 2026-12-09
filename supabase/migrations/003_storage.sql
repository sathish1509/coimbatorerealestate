-- 003_storage.sql — Storage bucket property-photos (public read, admin-only upload & delete)

insert into storage.buckets (id, name, public)
values ('property-photos', 'property-photos', true)
on conflict (id) do nothing;

drop policy if exists "property_photos_public_read" on storage.objects;
create policy "property_photos_public_read"
  on storage.objects for select
  using (bucket_id = 'property-photos');

drop policy if exists "property_photos_admin_insert" on storage.objects;
create policy "property_photos_admin_insert"
  on storage.objects for insert
  with check (bucket_id = 'property-photos' and public.is_admin());

drop policy if exists "property_photos_admin_delete" on storage.objects;
create policy "property_photos_admin_delete"
  on storage.objects for delete
  using (bucket_id = 'property-photos' and public.is_admin());

