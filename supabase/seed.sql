-- supabase/seed.sql — Optional DUMMY seed data for local/staging testing.
-- NEVER run against production by default. Delete or replace all rows before go-live.

-- DUMMY: business_settings row
insert into public.business_settings (
  id, business_name, tagline, logo_url, phone, whatsapp, email, address, opening_hours, about_story, about_photo_url
) values (
  1,
  'Coimbatore Real Estate',
  'COIMBATORE · VERIFIED LANDS',
  '/brand/logo.png',
  '+91 98422 00000',
  '919842200000',
  'hello@coimbatorealestate.example',
  '42, Race Course Road, Gopalapuram, Coimbatore 641018',
  'Mon – Sun · 9:00 AM – 7:00 PM',
  'I have been helping families and investors buy and sell verified land across Coimbatore for over 12 years — from Saravanampatti and Thudiyalur to Vadavalli and Pollachi Road. Every single plot on this website is personally visited by me and verified at the sub-registrar level before it is ever listed.',
  ''
) on conflict (id) do nothing;

-- DUMMY: Sample Coimbatore properties (draft first, add placeholder image row, then publish)
insert into public.properties (
  title, slug, description, location, landmark, district, pincode,
  land_area, area_unit, price_per_unit, property_type,
  facing, road_access, road_width_ft, is_corner_plot, plot_dimensions,
  approval_type, water_status, electricity_status, nearby_facilities,
  price_negotiable, extra_costs_note, is_featured,
  documents_verified, documents_verified_on, patta_available, ec_checked,
  status, is_published
) values
(
  '5 Cent Residential Land',
  '5-cent-residential-saravanampatti',
  'North-facing 5 cent residential plot in a calm, gated residential pocket of Saravanampatti. Clear title, single-owner patta, and immediate registration ready.',
  'Saravanampatti, Coimbatore',
  'Near CHIL SEZ IT Park',
  'Coimbatore',
  '641035',
  5, 'cent', 850000, 'Residential',
  'north', true, 30, false, '40 x 54 ft',
  'dtcp', 'available', 'available', array['IT Park (5 min)', 'CBSE School', 'Bus Stop'],
  true, 'Registration and stamp duty extra', true,
  true, '2026-11-20', true, true,
  'available', false
),
(
  '8 Cent Corner Plot',
  '8-cent-corner-plot-vadavalli',
  'Spacious 8 cent east-north corner plot overlooking the Marudhamalai foothills. Surrounded by newly built independent villas, underground EB cabling, and corporation drinking water pipeline.',
  'Vadavalli, Coimbatore',
  'Near Bharathiar University',
  'Coimbatore',
  '641046',
  8, 'cent', 925000, 'Residential',
  'north_east', true, 40, true, '60 x 58 ft',
  'dtcp', 'available', 'available', array['University (3 min)', 'Supermarket', 'Hospital'],
  false, 'Registration and legal documentation extra', true,
  true, '2026-10-05', true, true,
  'under_negotiation', false
),
(
  '1 Acre Agricultural Land',
  '1-acre-agricultural-pollachi-road',
  'Fertile red-soil 1 acre farmland with 45 yielding coconut trees, drip irrigation setup, and free agricultural EB service. Ideal for farmhouse or weekend retreat.',
  'Pollachi Road, Coimbatore',
  'Near Kinathukadavu NH-83',
  'Coimbatore',
  '642109',
  1, 'acre', 4800000, 'Agricultural',
  'east', true, 24, false, '200 x 217 ft',
  'panchayat', 'available', 'available', array['NH-83 Highway', 'Town Market (10 min)'],
  false, '', false,
  true, '2026-11-10', true, false,
  'sold', false
)
on conflict (slug) do nothing;

-- DUMMY: Private coordinates for the sample properties
insert into public.property_private_location (property_id, latitude, longitude, map_link)
select id, '11.0797', '77.0046', 'https://www.google.com/maps/dir/?api=1&destination=11.0797,77.0046'
from public.properties where slug = '5-cent-residential-saravanampatti'
on conflict (property_id) do nothing;

insert into public.property_private_location (property_id, latitude, longitude, map_link)
select id, '11.0247', '76.9016', 'https://www.google.com/maps/dir/?api=1&destination=11.0247,76.9016'
from public.properties where slug = '8-cent-corner-plot-vadavalli'
on conflict (property_id) do nothing;

insert into public.property_private_location (property_id, latitude, longitude, map_link)
select id, '10.8242', '77.0185', 'https://www.google.com/maps/dir/?api=1&destination=10.8242,77.0185'
from public.properties where slug = '1-acre-agricultural-pollachi-road'
on conflict (property_id) do nothing;

-- DUMMY: Private owner/deal details for the sample properties
insert into public.property_private_details (
  property_id, owner_name, owner_phone, survey_number, subdivision, commission_terms, min_acceptable_price, internal_notes
)
select id, 'Senthil Kumar', '+919843011111', '245/2A', '2A1', '2% on final sale price', 4000000, 'Sample seed note — replace before launch.'
from public.properties where slug = '5-cent-residential-saravanampatti'
on conflict (property_id) do nothing;

