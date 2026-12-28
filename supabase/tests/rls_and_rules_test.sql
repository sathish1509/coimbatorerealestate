-- supabase/tests/rls_and_rules_test.sql
-- Run against a migrated database in Supabase SQL Editor or psql.
-- Wrapped in BEGIN ... ROLLBACK so no test data is left behind.

begin;

do $$
declare
  v_admin_id uuid := '11111111-1111-1111-1111-111111111111';
  v_cust_a_id uuid := '22222222-2222-2222-2222-222222222222';
  v_cust_b_id uuid := '33333333-3333-3333-3333-333333333333';
  v_phone_u1_id uuid := '44444444-4444-4444-4444-444444444444';
  v_phone_u2_id uuid := '55555555-5555-5555-5555-555555555555';
  v_admin2_id uuid := '66666666-6666-6666-6666-666666666666';
  v_pub_prop_id uuid;
  v_draft_prop_id uuid;
  v_img_id uuid;
  v_draft_img_id uuid;
  v_enq_a_id uuid;
  v_enq_b_id uuid;
  v_cnt int;
  v_pub_flag boolean;
begin
  -- Confirm no private or customer-sensitive table is in supabase_realtime publication
  select count(*) into v_cnt
  from pg_publication_tables
  where pubname = 'supabase_realtime'
    and schemaname = 'public'
    and tablename in (
      'enquiry_admin_data',
      'property_private_location',
      'property_private_details',
      'price_history',
      'enquiries',
      'customer_profiles',
      'property_views',
      'customer_admin_data',
      'deletion_log'
    );
  if v_cnt <> 0 then
    raise exception 'Expected 0 private/customer tables in supabase_realtime, found %', v_cnt;
  end if;

  -- Seed minimal auth users using real Supabase auth.users.phone format (digits without leading '+')
  insert into auth.users (id, email, phone, raw_user_meta_data)
  values
    (v_admin_id, 'test-admin@example.com', null, '{}'::jsonb),
    (v_cust_a_id, null, '919999999901', '{"name":"Cust A","purpose":"buy"}'::jsonb),
    (v_cust_b_id, null, '919999999902', '{"name":"Cust B","purpose":"sell"}'::jsonb),
    (v_phone_u1_id, null, null, '{}'::jsonb),
    (v_phone_u2_id, null, null, '{}'::jsonb)
  on conflict (id) do nothing;

  update public.profiles set role = 'admin' where id = v_admin_id;

  -- Confirm handle_new_user normalised auth.users.phone ('919999999901') to E.164 '+919999999901'
  select count(*) into v_cnt from public.customer_profiles where id = v_cust_a_id and phone = '+919999999901';
  if v_cnt <> 1 then raise exception 'Expected customer_profiles.phone to be normalised to +919999999901'; end if;

  -- Independent phone uniqueness test (not relying on signup trigger)
  insert into public.customer_profiles (id, name, phone, purpose)
  values (v_phone_u1_id, 'Phone User 1', '+919999999955', 'buy');
  begin
    insert into public.customer_profiles (id, name, phone, purpose)
    values (v_phone_u2_id, 'Phone User 2', '+919999999955', 'buy');
    raise exception 'Expected unique_violation on duplicate customer_profiles.phone';
  exception when unique_violation then
    null;
  end;

  -- =========================================================
  -- 1. ADMIN ROLE TESTS
  -- =========================================================
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- Publish guard: exact error text when publishing without a photo
  begin
    insert into public.properties (title, slug, location, land_area, price_per_unit, property_type, status, is_published)
    values ('Test No Photo', 'test-no-photo-rls', 'Saravanampatti', 5, 800000, 'Residential', 'available', true);
    raise exception 'Expected publish guard to block publishing without photo';
  exception when raise_exception then
    if sqlerrm <> 'Cannot publish property without at least one photo.' then
      raise exception 'Unexpected publish guard error: %', sqlerrm;
    end if;
  end;

  -- Create published property + draft property (with image on draft too)
  insert into public.properties (title, slug, location, land_area, price_per_unit, property_type, status, is_published)
  values ('Test Published Plot', 'test-pub-rls', 'Saravanampatti', 5, 800000, 'Residential', 'available', false)
  returning id into v_pub_prop_id;

  insert into public.property_images (property_id, image_url, thumb_url, display_order)
  values (v_pub_prop_id, 'full/test.jpg', 'thumbs/test.jpg', 0)
  returning id into v_img_id;

  update public.properties set is_published = true where id = v_pub_prop_id;

  insert into public.properties (title, slug, location, land_area, price_per_unit, property_type, status, is_published)
  values ('Test Draft Plot', 'test-draft-rls', 'Vadavalli', 4, 700000, 'Residential', 'draft', false)
  returning id into v_draft_prop_id;

  insert into public.property_images (property_id, image_url, thumb_url, display_order)
  values (v_draft_prop_id, 'full/draft.jpg', 'thumbs/draft.jpg', 0)
  returning id into v_draft_img_id;

  insert into public.property_private_location (property_id, latitude, longitude)
  values (v_pub_prop_id, '11.08', '77.00');

  insert into public.property_private_details (property_id, owner_name, owner_phone, min_acceptable_price)
  values (v_pub_prop_id, 'Test Owner', '+919842200001', 3800000);

  -- Admin positive reads
  select count(*) into v_cnt from public.properties where id in (v_pub_prop_id, v_draft_prop_id);
  if v_cnt <> 2 then raise exception 'Admin should see both published and draft properties'; end if;

  select count(*) into v_cnt from public.property_private_location where property_id = v_pub_prop_id;
  if v_cnt <> 1 then raise exception 'Admin should see property_private_location'; end if;

  select count(*) into v_cnt from public.property_private_details where property_id = v_pub_prop_id;
  if v_cnt <> 1 then raise exception 'Admin should see property_private_details'; end if;

  -- Price history trigger test
  update public.properties set price_per_unit = 850000 where id = v_pub_prop_id;
  select count(*) into v_cnt from public.price_history
  where property_id = v_pub_prop_id and old_price_per_unit = 800000 and new_price_per_unit = 850000;
  if v_cnt <> 1 then raise exception 'Expected 1 price_history row after price update, got %', v_cnt; end if;

  -- Storage admin read, write & delete test
  insert into storage.objects (bucket_id, name, owner)
  values ('property-photos', 'full/rls-test.jpg', v_admin_id), ('brand', 'rls-logo.png', v_admin_id);
  select count(*) into v_cnt from storage.objects where bucket_id = 'property-photos' and name = 'full/rls-test.jpg';
  if v_cnt <> 1 then raise exception 'Admin should see uploaded storage.objects'; end if;
  update storage.objects set name = 'full/rls-test-2.jpg' where bucket_id = 'property-photos' and name = 'full/rls-test.jpg';
  delete from storage.objects where bucket_id = 'brand' and name = 'rls-logo.png';

  -- =========================================================
  -- 2. GUEST (ANON) ROLE TESTS
  -- =========================================================
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;

  -- Negative: guest has no SELECT privilege on property_cards, base properties, or property_images (Welcome Gate, migration 018)
  begin
    perform count(*) from public.property_cards;
    raise exception 'Guest should not have SELECT privilege on property_cards';
  exception when insufficient_privilege then
    null;
  end;

  -- Positive: guest can still read business_settings (public contact details)
  perform count(*) from public.business_settings;

  -- Negative: guest has no SELECT privilege on base properties or property_images
  begin
    perform count(*) from public.properties;
    raise exception 'Guest should not have SELECT privilege on base properties';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform count(*) from public.property_images;
    raise exception 'Guest should not have SELECT privilege on property_images';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform count(*) from public.property_views;
    raise exception 'Guest should not have SELECT privilege on property_views';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform count(*) from public.customer_admin_data;
    raise exception 'Guest should not have SELECT privilege on customer_admin_data';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform public.admin_anonymise_customer(v_cust_a_id);
    raise exception 'Guest should not have EXECUTE privilege on admin_anonymise_customer()';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform * from public.admin_list_customers();
    raise exception 'Guest should not have EXECUTE privilege on admin_list_customers()';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform * from public.admin_get_customer_saved(v_cust_a_id);
    raise exception 'Guest should not have EXECUTE privilege on admin_get_customer_saved()';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform public.record_property_view(v_pub_prop_id, 'list');
    raise exception 'Guest should not have EXECUTE privilege on record_property_view()';
  exception when insufficient_privilege then
    null;
  end;

  -- Negative: guest cannot list storage.objects in property-photos or brand
  select count(*) into v_cnt from storage.objects where bucket_id in ('property-photos', 'brand');
  if v_cnt <> 0 then raise exception 'Guest must not list storage.objects'; end if;

  select count(*) into v_cnt from public.property_private_location;
  if v_cnt <> 0 then raise exception 'Guest should see 0 rows in property_private_location'; end if;

  select count(*) into v_cnt from public.property_private_details;
  if v_cnt <> 0 then raise exception 'Guest should see 0 rows in property_private_details'; end if;

  select count(*) into v_cnt from public.price_history;
  if v_cnt <> 0 then raise exception 'Guest should see 0 rows in price_history'; end if;

  begin
    perform count(*) from public.enquiries;
    raise exception 'Guest should not have SELECT privilege on enquiries';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform count(*) from public.enquiry_admin_data;
    raise exception 'Guest should not have SELECT privilege on enquiry_admin_data';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform public.delete_own_account();
    raise exception 'Guest should not have EXECUTE privilege on delete_own_account()';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform public.admin_update_enquiry(gen_random_uuid(), 'Closed', null, false, null, false);
    raise exception 'Guest should not have EXECUTE privilege on admin_update_enquiry()';
  exception when insufficient_privilege then
    null;
  end;

  begin
    insert into public.business_settings (id, business_name, phone, whatsapp)
    values (2, 'Hack', '+910000000000', '910000000000');
    raise exception 'Guest should not be able to write business_settings';
  exception when insufficient_privilege then
    null;
  end;

  begin
    insert into storage.objects (bucket_id, name) values ('property-photos', 'full/anon-hack.jpg');
    raise exception 'Guest should not be able to insert into property-photos';
  exception when insufficient_privilege then
    null;
  end;

  -- =========================================================
  -- 3. CUSTOMER A & B ISOLATION TESTS
  -- =========================================================
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust_a_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- Phone guard normalises auth.users.phone ('919999999901') -> '+919999999901' even if spoofed
  insert into public.enquiries (user_id, property_id, enquiry_type, purpose, customer_name, phone)
  values (v_cust_a_id, v_pub_prop_id, 'location_request', 'buy', 'Cust A', '+910000000000')
  returning id into v_enq_a_id;

  select count(*) into v_cnt from public.enquiries where id = v_enq_a_id and phone = '+919999999901';
  if v_cnt <> 1 then raise exception 'Enquiry phone must be normalised to +919999999901 from auth.users.phone'; end if;

  -- One location_request per customer per property
  begin
    insert into public.enquiries (user_id, property_id, enquiry_type, purpose, customer_name, phone)
    values (v_cust_a_id, v_pub_prop_id, 'location_request', 'buy', 'Cust A', '+919999999901');
    raise exception 'Expected unique_violation on second location_request';
  exception when unique_violation then
    null;
  end;

  -- Customer cannot set status != 'New' or visit_date on insert
  begin
    insert into public.enquiries (user_id, enquiry_type, purpose, customer_name, phone, status, visit_date)
    values (v_cust_a_id, 'general', 'buy', 'Cust A', '+919999999901', 'Visited', current_date);
    raise exception 'Customer should not be able to set status/visit_date on insert';
  exception when insufficient_privilege then
    null;
  end;

  -- Customer A cannot insert an enquiry or saved_property with Customer B's user_id
  begin
    insert into public.enquiries (user_id, enquiry_type, purpose, customer_name, phone)
    values (v_cust_b_id, 'general', 'buy', 'Spoof', '+919999999901');
    raise exception 'Customer A must not insert enquiry with Customer B user_id';
  exception when insufficient_privilege then
    null;
  end;

  begin
    insert into public.saved_properties (user_id, property_id)
    values (v_cust_b_id, v_pub_prop_id);
    raise exception 'Customer A must not insert saved_properties with Customer B user_id';
  exception when insufficient_privilege then
    null;
  end;

  insert into public.saved_properties (user_id, property_id) values (v_cust_a_id, v_pub_prop_id);

  -- Customer A view tracking tests
  if public.record_property_view(v_pub_prop_id, 'list') is not true then
    raise exception 'Expected first record_property_view to return true';
  end if;
  if public.record_property_view(v_pub_prop_id, 'list') is not false then
    raise exception 'Expected duplicate record_property_view within 60 mins to return false';
  end if;
  begin
    perform public.record_property_view(v_draft_prop_id, 'list');
    raise exception 'Customer must not record view for draft property';
  exception when raise_exception then
    if sqlerrm <> 'Property is not published' then
      raise exception 'Unexpected error on draft view: %', sqlerrm;
    end if;
  end;

  select count(*) into v_cnt from public.property_views;
  if v_cnt <> 0 then raise exception 'Customer must see 0 rows in property_views'; end if;

  begin
    insert into public.property_views (user_id, property_id, source) values (v_cust_a_id, v_pub_prop_id, 'list');
    raise exception 'Customer must not insert directly into property_views';
  exception when insufficient_privilege then
    null;
  end;

  -- Customer B creates an enquiry & saves a property
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust_b_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.enquiries (user_id, enquiry_type, purpose, customer_name, phone)
  values (v_cust_b_id, 'general', 'sell', 'Cust B', '+919999999902')
  returning id into v_enq_b_id;

  insert into public.saved_properties (user_id, property_id) values (v_cust_b_id, v_pub_prop_id);

  -- Admin adds internal notes & updates status via admin_update_enquiry RPC
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.enquiry_admin_data (enquiry_id, internal_notes, next_follow_up_date)
  values (v_enq_a_id, 'Secret admin note', current_date + 1);

  perform public.admin_update_enquiry(v_enq_a_id, 'Contacted', null, false, null, false);

  -- Switch back to Customer A and verify isolation & narrow GRANTs
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust_a_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into v_cnt from public.customer_profiles where id = v_cust_a_id;
  if v_cnt <> 1 then raise exception 'Customer A should see own profile'; end if;

  select count(*) into v_cnt from public.customer_profiles where id = v_cust_b_id;
  if v_cnt <> 0 then raise exception 'Customer A must not see Customer B profile'; end if;

  select count(*) into v_cnt from public.saved_properties where user_id = v_cust_a_id;
  if v_cnt <> 1 then raise exception 'Customer A should see own saved property'; end if;

  select count(*) into v_cnt from public.saved_properties where user_id = v_cust_b_id;
  if v_cnt <> 0 then raise exception 'Customer A must not see Customer B saved_properties'; end if;

  select count(*) into v_cnt from public.enquiries;
  if v_cnt <> 1 then raise exception 'Customer A should see only 1 enquiry in base table, saw %', v_cnt; end if;

  select count(*) into v_cnt from public.customer_enquiries;
  if v_cnt <> 1 then raise exception 'Customer A should see only 1 enquiry in view, saw %', v_cnt; end if;

  select count(*) into v_cnt from public.enquiries where id = v_enq_b_id;
  if v_cnt <> 0 then raise exception 'Customer A must not see Customer B enquiry in base table'; end if;

  select count(*) into v_cnt from public.customer_enquiries where id = v_enq_b_id;
  if v_cnt <> 0 then raise exception 'Customer A must not see Customer B enquiry in view'; end if;

  select count(*) into v_cnt from public.enquiry_admin_data;
  if v_cnt <> 0 then raise exception 'Customer A must see 0 rows in enquiry_admin_data'; end if;

  select count(*) into v_cnt from public.property_private_location;
  if v_cnt <> 0 then raise exception 'Customer A must see 0 rows in property_private_location'; end if;

  select count(*) into v_cnt from public.property_private_details;
  if v_cnt <> 0 then raise exception 'Customer A must see 0 rows in property_private_details'; end if;

  select count(*) into v_cnt from public.price_history;
  if v_cnt <> 0 then raise exception 'Customer A must see 0 rows in price_history'; end if;

  select count(*) into v_cnt from public.customer_admin_data;
  if v_cnt <> 0 then raise exception 'Customer A must see 0 rows in customer_admin_data'; end if;

  begin
    insert into public.customer_admin_data (user_id, tag, notes) values (v_cust_a_id, 'hot', 'self');
    raise exception 'Customer A must not insert into customer_admin_data';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform public.admin_anonymise_customer(v_cust_b_id);
    raise exception 'Customer A must not call admin_anonymise_customer';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform * from public.admin_list_customers();
    raise exception 'Customer A must not call admin_list_customers';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform * from public.admin_get_customer_saved(v_cust_b_id);
    raise exception 'Customer A must not call admin_get_customer_saved';
  exception when insufficient_privilege then
    null;
  end;

  select count(*) into v_cnt from storage.objects where bucket_id in ('property-photos', 'brand');
  if v_cnt <> 0 then raise exception 'Customer A must not list storage.objects'; end if;

  -- Customer cannot write business_settings
  begin
    update public.business_settings set business_name = 'Hacked' where id = 1;
    raise exception 'Customer A must not be able to update business_settings';
  exception when insufficient_privilege then
    null;
  end;

  -- Customer has NO UPDATE or DELETE privilege on enquiries, nor EXECUTE on admin_update_enquiry
  begin
    update public.enquiries set status = 'Closed' where id = v_enq_a_id;
    raise exception 'Customer must not have UPDATE privilege on enquiries';
  exception when insufficient_privilege then
    null;
  end;

  begin
    delete from public.enquiries where id = v_enq_a_id;
    raise exception 'Customer must not have DELETE privilege on enquiries';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform public.admin_update_enquiry(v_enq_a_id, 'Closed', null, false, null, false);
    raise exception 'Customer must not be able to call admin_update_enquiry';
  exception when insufficient_privilege then
    null;
  end;

  -- Customer cannot modify role, property price/status, or own phone
  update public.profiles set role = 'admin' where id = v_cust_a_id;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 0 then raise exception 'Customer must not be able to update profiles.role'; end if;

  update public.properties set price_per_unit = 1, status = 'sold' where id = v_pub_prop_id;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 0 then raise exception 'Customer must not be able to update properties'; end if;

  begin
    update public.customer_profiles set phone = '+910000000001' where id = v_cust_a_id;
    raise exception 'Customer must not be able to modify customer_profiles.phone';
  exception when raise_exception then
    if sqlerrm not ilike '%Phone number cannot be modified%' then
      raise exception 'Unexpected error on phone update: %', sqlerrm;
    end if;
  end;

  -- Customer cannot write/delete storage.objects
  begin
    insert into storage.objects (bucket_id, name) values ('brand', 'cust-hack.png');
    raise exception 'Customer must not be able to insert into brand bucket';
  exception when insufficient_privilege then
    null;
  end;

  delete from storage.objects where bucket_id = 'property-photos' and name = 'full/rls-test-2.jpg';
  get diagnostics v_cnt = row_count;
  if v_cnt <> 0 then raise exception 'Customer must not be able to delete storage.objects'; end if;

  -- =========================================================
  -- 4. DELETE_OWN_ACCOUNT ISOLATION TEST
  -- =========================================================
  -- Anon cannot execute perform_customer_anonymise_and_delete(uuid, text, uuid) directly
  reset role;
  set local role anon;
  begin
    perform public.perform_customer_anonymise_and_delete(v_cust_a_id, 'admin', v_admin_id);
    raise exception 'Anon must not be able to execute perform_customer_anonymise_and_delete';
  exception when insufficient_privilege then
    null;
  end;

  -- Customer cannot execute perform_customer_anonymise_and_delete(uuid, text, uuid) directly
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust_a_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.perform_customer_anonymise_and_delete(v_cust_a_id, 'customer', v_cust_a_id);
    raise exception 'Customer must not be able to execute perform_customer_anonymise_and_delete';
  exception when insufficient_privilege then
    null;
  end;

  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_cust_b_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- Customer B cannot read deletion_log
  select count(*) into v_cnt from public.deletion_log;
  if v_cnt <> 0 then
    raise exception 'Customer must see 0 rows in deletion_log, saw %', v_cnt;
  end if;

  -- Customer B creates a real enquiry with personal fields before deleting account
  insert into public.enquiries (
    user_id, purpose, customer_name, email, message, budget,
    sell_location, sell_area, sell_expected_price
  )
  values (
    v_cust_b_id, 'sell', 'Cust B', 'custb@example.com', 'Please call me', '50L',
    'Pollachi', '2 acres', '55L'
  )
  returning id into v_enq_b_id;

  perform public.delete_own_account();

  reset role;
  select count(*) into v_cnt from auth.users where id = v_cust_b_id;
  if v_cnt <> 0 then raise exception 'Expected delete_own_account() to delete calling user v_cust_b_id'; end if;

  select count(*) into v_cnt from auth.users where id in (v_cust_a_id, v_admin_id);
  if v_cnt <> 2 then raise exception 'Expected delete_own_account() to leave other users intact'; end if;

  select count(*) into v_cnt from public.enquiries
  where id = v_enq_b_id
    and user_id is null
    and customer_name = 'Deleted customer'
    and phone = 'Deleted customer'
    and email is null
    and message is null
    and sell_location is null
    and sell_area is null
    and sell_expected_price is null
    and budget is null;
  if v_cnt <> 1 then raise exception 'Expected delete_own_account() to anonymise Customer B enquiry'; end if;

  select count(*) into v_cnt from public.deletion_log
  where requested_by = 'customer' and performed_by = v_cust_b_id;
  if v_cnt <> 1 then raise exception 'Expected deletion_log entry for customer self-deletion'; end if;

  -- =========================================================
  -- 5. AUTO-UNPUBLISH ON LAST PHOTO DELETE
  -- =========================================================
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  delete from public.property_images where id = v_img_id;
  select is_published into v_pub_flag from public.properties where id = v_pub_prop_id;
  if v_pub_flag is true then
    raise exception 'Expected property to auto-unpublish when its last photo is deleted';
  end if;

  -- =========================================================
  -- 6. ADMIN ANONYMISE CUSTOMER, GUARDS, LOG & PAGING TEST
  -- =========================================================
  -- Invalid sort value, huge limit, negative offset, and escaped '%' wildcard
  select count(*) into v_cnt from public.admin_list_customers(p_search => 'Cust A', p_sort => 'DROP TABLE', p_limit => 999999, p_offset => -10);
  if v_cnt <> 1 then raise exception 'Expected admin_list_customers search to find Cust A even with invalid sort and huge limit'; end if;

  select count(*) into v_cnt from public.admin_list_customers(p_search => '%', p_limit => 10, p_offset => 0);
  if v_cnt <> 0 then raise exception 'Expected admin_list_customers to escape %% wildcard in p_search'; end if;

  -- Admin cannot delete themselves via admin_anonymise_customer or delete_own_account
  begin
    perform public.admin_anonymise_customer(v_admin_id);
    raise exception 'Admin must not be able to delete themselves via admin_anonymise_customer';
  exception when raise_exception or insufficient_privilege then
    if sqlerrm not ilike '%Admin cannot delete their own account%' then
      raise exception 'Unexpected error on admin self-delete: %', sqlerrm;
    end if;
  end;

  begin
    perform public.delete_own_account();
    raise exception 'Admin must not be able to delete themselves via delete_own_account';
  exception when raise_exception or insufficient_privilege then
    if sqlerrm not ilike '%Cannot delete or anonymise an admin account%' then
      raise exception 'Unexpected error on admin delete_own_account: %', sqlerrm;
    end if;
  end;

  -- Seed a second admin and verify admin cannot delete another admin
  reset role;
  insert into auth.users (id, email, phone, raw_user_meta_data)
  values (v_admin2_id, 'test-admin2@example.com', null, '{}'::jsonb);
  insert into public.profiles (id, role, full_name)
  values (v_admin2_id, 'admin', 'Test Admin 2');

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;

  begin
    perform public.admin_anonymise_customer(v_admin2_id);
    raise exception 'Admin must not be able to delete another admin';
  exception when raise_exception or insufficient_privilege then
    if sqlerrm not ilike '%Cannot delete or anonymise an admin account%' then
      raise exception 'Unexpected error on deleting another admin: %', sqlerrm;
    end if;
  end;

  perform public.admin_anonymise_customer(v_cust_a_id);
  select count(*) into v_cnt from auth.users where id = v_cust_a_id;
  if v_cnt <> 0 then raise exception 'Expected admin_anonymise_customer to delete auth.users row'; end if;

  select count(*) into v_cnt from public.customer_profiles where id = v_cust_a_id;
  if v_cnt <> 0 then raise exception 'Expected admin_anonymise_customer to delete customer_profiles'; end if;

  select count(*) into v_cnt from public.saved_properties where user_id = v_cust_a_id;
  if v_cnt <> 0 then raise exception 'Expected admin_anonymise_customer to delete saved_properties'; end if;

  select count(*) into v_cnt from public.property_views where user_id = v_cust_a_id;
  if v_cnt <> 0 then raise exception 'Expected admin_anonymise_customer to delete property_views'; end if;

  select count(*) into v_cnt from public.enquiries
  where id = v_enq_a_id
    and user_id is null
    and customer_name = 'Deleted customer'
    and phone = 'Deleted customer'
    and email is null
    and message is null
    and sell_location is null
    and sell_area is null
    and sell_expected_price is null
    and budget is null;
  if v_cnt <> 1 then raise exception 'Expected admin_anonymise_customer to scrub all personal data on enquiry'; end if;

  select count(*) into v_cnt from public.enquiry_admin_data where enquiry_id = v_enq_a_id and internal_notes is not null;
  if v_cnt <> 0 then raise exception 'Expected admin_anonymise_customer to clear enquiry_admin_data.internal_notes'; end if;

  select count(*) into v_cnt from public.deletion_log
  where requested_by = 'admin' and performed_by = v_admin_id;
  if v_cnt <> 1 then raise exception 'Expected deletion_log entry for admin anonymisation'; end if;

  -- =========================================================
  -- 6. ADMIN MFA (AAL1 vs AAL2) DB-LEVEL ENFORCEMENT TESTS
  -- =========================================================
  reset role;
  insert into auth.mfa_factors (
    id,
    user_id,
    friendly_name,
    factor_type,
    status,
    created_at,
    updated_at,
    secret
  )
  values (
    '99999999-9999-9999-9999-999999999999',
    v_admin_id,
    'Test TOTP',
    'totp',
    'verified',
    now(),
    now(),
    'JBSWY3DPEHPK3PXP'
  )
  on conflict (id) do update
  set user_id = excluded.user_id,
      factor_type = 'totp',
      status = 'verified',
      updated_at = now();

  -- AAL1 admin token must read zero admin rows and cannot call admin functions
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal1')::text,
    true
  );
  set local role authenticated;

  if public.is_admin() then
    raise exception 'Expected public.is_admin() to be FALSE for aal1 when verified MFA factor exists';
  end if;

  select count(*) into v_cnt from public.property_private_location where property_id = v_pub_prop_id;
  if v_cnt <> 0 then raise exception 'Expected 0 property_private_location rows for aal1 admin'; end if;

  select count(*) into v_cnt from public.property_private_details where property_id = v_pub_prop_id;
  if v_cnt <> 0 then raise exception 'Expected 0 property_private_details rows for aal1 admin'; end if;

  select count(*) into v_cnt from public.enquiry_admin_data;
  if v_cnt <> 0 then raise exception 'Expected 0 enquiry_admin_data rows for aal1 admin'; end if;

  select count(*) into v_cnt from public.customer_admin_data;
  if v_cnt <> 0 then raise exception 'Expected 0 customer_admin_data rows for aal1 admin'; end if;

  begin
    perform * from public.admin_list_customers();
    raise exception 'Expected admin_list_customers() to fail for aal1 admin';
  exception when raise_exception then
    null;
  end;

  begin
    perform * from public.admin_get_land_views_report();
    raise exception 'Expected admin_get_land_views_report() to fail for aal1 admin';
  exception when raise_exception then
    null;
  end;

  -- AAL2 admin token must succeed
  reset role;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_admin_id, 'role', 'authenticated', 'aal', 'aal2')::text,
    true
  );
  set local role authenticated;

  if not public.is_admin() then
    raise exception 'Expected public.is_admin() to be TRUE for aal2 when verified MFA factor exists';
  end if;

  select count(*) into v_cnt from public.property_private_location where property_id = v_pub_prop_id;
  if v_cnt <> 1 then raise exception 'Expected aal2 admin to read property_private_location'; end if;

  select count(*) into v_cnt from public.property_private_details where property_id = v_pub_prop_id;
  if v_cnt <> 1 then raise exception 'Expected aal2 admin to read property_private_details'; end if;

  perform * from public.admin_list_customers();

  -- Customers remain unaffected
  reset role;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_cust_b_id, 'role', 'authenticated', 'aal', 'aal1')::text,
    true
  );
  set local role authenticated;

  if public.is_admin() then
    raise exception 'Expected public.is_admin() to be FALSE for customer';
  end if;
  select count(*) into v_cnt from public.property_cards where id = v_pub_prop_id;
  if v_cnt <> 1 then raise exception 'Expected customer to still read published property_cards'; end if;

  raise notice 'ALL RLS AND RULE TESTS PASSED';
end $$;

rollback;
