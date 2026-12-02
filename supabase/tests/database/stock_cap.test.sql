-- pgTAP: the purchasable cap follows real stock, so the cart quote and place_order agree.
begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

-- ---------------------------------------------------------------------------
-- Fixtures (superuser): one active store selling one variant with 7 in stock and a limit of 10.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('a1000000-0000-0000-0000-000000000001', 'stock-vendor@test.local',
    '{"full_name": "Stock Vendor", "account_type": "vendor"}'),
  ('a1000000-0000-0000-0000-000000000002', 'stock-buyer@test.local',
    '{"full_name": "Stock Buyer", "account_type": "customer"}');

insert into public.delivery_zones (id, key, fee_minor, free_over_minor, min_days, max_days) values
  ('a2000000-0000-0000-0000-000000000001', 'stock_test_zone', 10000, null, 2, 4);
insert into public.cities (id, name, province, zone_id, cod_available) values
  ('a3000000-0000-0000-0000-000000000001', 'Stocktown', 'Punjab',
    'a2000000-0000-0000-0000-000000000001', true);

insert into public.stores (id, owner_id, store_name, slug, status, city_id) values
  ('a4000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001',
    'Stock Test Store', 'stock-test-store', 'active', 'a3000000-0000-0000-0000-000000000001');
insert into public.categories (id, parent_id, slug, name, icon_key, position) values
  ('a5000000-0000-0000-0000-000000000001', null, 'stock-test-category', 'Stock test', 'phones', 99);
insert into public.products (id, store_id, category_id, slug, title, status) values
  ('a6000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-000000000001',
    'a5000000-0000-0000-0000-000000000001', 'stock-test-product', 'Stock test product', 'active');
insert into public.product_variants (id, product_id, sku, price_minor, stock_on_hand, max_per_order) values
  ('a7000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000001',
    'STOCK-TEST-1', 100000, 7, 10);

-- ---------------------------------------------------------------------------
-- Anonymous buyers see the cap, never the count above it
-- ---------------------------------------------------------------------------
set local role anon;

select is(
  (select purchasable_max::int from public.product_variants
   where id = 'a7000000-0000-0000-0000-000000000001'),
  7, 'the cap is the stock when stock is below the per-order limit');

select throws_ok(
  $$ select stock_on_hand from public.product_variants $$,
  '42501', null, 'anon still cannot read stock_on_hand');

select is(
  public.quote_cart('[{"variant_id": "a7000000-0000-0000-0000-000000000001", "quantity": 8}]')
    #>> '{lines,0,status}',
  'quantity_reduced', 'a quantity above stock is reduced in the quote, not reported ok');

select is(
  (public.quote_cart('[{"variant_id": "a7000000-0000-0000-0000-000000000001", "quantity": 8}]')
    #>> '{lines,0,purchasable_quantity}')::int,
  7, 'the quote offers what stock allows');

select is(
  public.quote_cart('[{"variant_id": "a7000000-0000-0000-0000-000000000001", "quantity": 7}]')
    #>> '{lines,0,status}',
  'ok', 'a quantity within stock is ok');

reset role;

-- ---------------------------------------------------------------------------
-- A customer whose cart exceeds stock is told so, fixes it, and can place the order
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "a1000000-0000-0000-0000-000000000002", "role": "authenticated"}', true);

select lives_ok(
  $$ select public.cart_add('a7000000-0000-0000-0000-000000000001', 8) $$,
  'a customer can add more than is in stock (up to the per-order limit)');

-- A fixed id needs the superuser (clients cannot choose one); the claims still name the buyer.
reset role;
insert into public.addresses (id, user_id, recipient_name, phone_e164, city_id, area, street) values
  ('a8000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'Stock Buyer',
    '+923001234567', 'a3000000-0000-0000-0000-000000000001', 'Model Town', 'Street 1');
set local role authenticated;

select is(
  public.checkout_quote('a8000000-0000-0000-0000-000000000001') ->> 'blocker',
  'lines_need_attention', 'checkout blocks a line above stock instead of reporting it placeable');

select throws_ok(
  $$ select public.place_order(
       'a9000000-0000-0000-0000-000000000001',
       'a8000000-0000-0000-0000-000000000001',
       (public.checkout_quote('a8000000-0000-0000-0000-000000000001') #>> '{cart,total_minor}')::bigint) $$,
  'EL002', null, 'place_order refuses the same cart');

select lives_ok(
  $$ select public.cart_set_quantity('a7000000-0000-0000-0000-000000000001', 7) $$,
  'the buyer can set the quantity to what is offered');

select is(
  (public.checkout_quote('a8000000-0000-0000-0000-000000000001') ->> 'can_place')::boolean,
  true, 'the corrected cart can be placed');

select isnt(
  public.place_order(
    'a9000000-0000-0000-0000-000000000002',
    'a8000000-0000-0000-0000-000000000001',
    (public.checkout_quote('a8000000-0000-0000-0000-000000000001') #>> '{cart,total_minor}')::bigint),
  null, 'place_order accepts the corrected cart');

reset role;

select is(
  (select stock_on_hand from public.product_variants
   where id = 'a7000000-0000-0000-0000-000000000001'),
  0, 'the placed quantity left stock');

select * from finish();
rollback;
