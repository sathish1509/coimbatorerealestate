-- 008_storage_indexes_and_brand_bucket.sql — Query indexes, property-photos limits, and brand storage bucket

-- 1. Performance indexes (idempotent)
create index if not exists idx_properties_slug on public.properties (slug);
create index if not exists idx_properties_status on public.properties (status);
create index if not exists idx_properties_is_published on public.properties (is_published);
create index if not exists idx_properties_created_at on public.properties (created_at desc);

create index if not exists idx_property_images_property_id on public.property_images (property_id);

create index if not exists idx_enquiries_user_id on public.enquiries (user_id);
create index if not exists idx_enquiries_property_id on public.enquiries (property_id);
create index if not exists idx_enquiries_created_at on public.enquiries (created_at desc);

create index if not exists idx_saved_properties_user_id on public.saved_properties (user_id);
create index if not exists idx_saved_properties_property_id on public.saved_properties (property_id);

-- 2. Enforce 1 MB limit and allowed image MIME types on property-photos bucket
update storage.buckets
set
  public = true,
  file_size_limit = 1048576,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'property-photos';

-- 3. Create brand bucket (public read, admin-only write, 1 MB limit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'brand',
  'brand',
  true,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 1048576,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "brand_public_read" on storage.objects;
create policy "brand_public_read"
  on storage.objects for select
  using (bucket_id = 'brand');

drop policy if exists "brand_admin_insert" on storage.objects;
create policy "brand_admin_insert"
  on storage.objects for insert
  with check (bucket_id = 'brand' and public.is_admin());

drop policy if exists "brand_admin_update" on storage.objects;
create policy "brand_admin_update"
  on storage.objects for update
  using (bucket_id = 'brand' and public.is_admin())
  with check (bucket_id = 'brand' and public.is_admin());

drop policy if exists "brand_admin_delete" on storage.objects;
create policy "brand_admin_delete"
  on storage.objects for delete
  using (bucket_id = 'brand' and public.is_admin());

