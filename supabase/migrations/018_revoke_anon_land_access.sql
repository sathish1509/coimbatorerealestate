-- 018_revoke_anon_land_access.sql — Enforce Welcome Gate server-side by revoking anon SELECT on property_cards, properties, and property_images.
-- Guests can still read public.business_settings (public contact details, brand info).
-- Authenticated customers continue reading published properties via property_cards and base tables per existing RLS.

revoke all on public.property_cards from public, anon;
grant select on public.property_cards to authenticated;

revoke all on public.properties from public, anon;
grant select, insert, update, delete on public.properties to authenticated;

revoke all on public.property_images from public, anon;
grant select, insert, update, delete on public.property_images to authenticated;

-- Explicitly preserve public read on business_settings for Call / WhatsApp / Privacy links on the Welcome screen.
grant select on public.business_settings to anon, authenticated;
