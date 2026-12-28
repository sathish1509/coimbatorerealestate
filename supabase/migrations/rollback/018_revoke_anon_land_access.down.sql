-- 018_revoke_anon_land_access.down.sql — Rollback for 018_revoke_anon_land_access.sql.
-- Restores anon SELECT on public.property_cards (matching migration 012 open-card browsing).
-- Base public.properties and public.property_images remain authenticated-only per migration 012.
-- Note: Do NOT run this file in normal migrate runs (place in manual rollback only).

grant select on public.property_cards to anon, authenticated;
