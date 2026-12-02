-- pgTAP: cart policies and column grants, server pricing (quote_cart as anon), line validation,
-- caps, the 50-line limit and merge_cart.
begin;

create extension if not exists pgtap with schema extensions;

select plan(52);

-- ---------------------------------------------------------------------------
-- Fixtures (superuser)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('d2010000-0000-0000-0000-000000000001', 'cart-a@test.local', '{"full_name": "Cart A", "account_type": "customer"}'),
  ('d2010000-0000-0000-0000-000000000002', 'cart-b@test.local', '{"full_name": "Cart B", "account_type": "customer"}'),
  ('d2010000-0000-0000-0000-000000000003', 'cart-v@test.local', '{"full_name": "Cart V", "account_type": "vendor"}');
insert into public.delivery_zones (id, key, fee_minor, free_over_minor, min_days, max_days) values
  ('d2020000-0000-0000-0000-000000000001', 'cart_test_zone', 20000, 500000, 2, 4);
insert into public.cities (id, name, province, zone_id) values
  ('d2030000-0000-0000-0000-000000000001', 'Carttown', 'Punjab', 'd2020000-0000-0000-0000-000000000001');
insert into public.stores (id, owner_id, store_name, slug, status) values
  ('d2040000-0000-0000-0000-000000000001', 'd2010000-0000-0000-0000-000000000003', 'Cart Store', 'cart-store', 'active');
insert into public.categories (id, parent_id, slug, name) values
  ('d2050000-0000-0000-0000-000000000001', null, 'cart-test', 'Cart test');
insert into public.products (id, store_id, category_id, slug, title, option_names, status) values
  ('d2070000-0000-0000-0000-000000000001', 'd2040000-0000-0000-0000-000000000001',
    'd2050000-0000-0000-0000-000000000001', 'cart-listed', 'Cart listed', '{Size}', 'active'),
  ('d2070000-0000-0000-0000-000000000002', 'd2040000-0000-0000-0000-000000000001',
    'd2050000-0000-0000-0000-000000000001', 'cart-draft', 'Cart draft', '{}', 'draft'),
  ('d2070000-0000-0000-0000-000000000003', 'd2040000-0000-0000-0000-000000000001',
    'd2050000-0000-0000-0000-000000000001', 'cart-many', 'Cart many', '{Size}', 'active');
-- VA ok, VB 2 left, VC inactive, VD sold out, VU unlisted product.
insert into public.product_variants (id, product_id, sku, option_values, price_minor, stock_on_hand, max_per_order, is_active) values
  ('d2080000-0000-0000-0000-00000000000a', 'd2070000-0000-0000-0000-000000000001', 'CART-A', '{S}', 100000, 20, 5, true),
  ('d2080000-0000-0000-0000-00000000000b', 'd2070000-0000-0000-0000-000000000001', 'CART-B', '{M}', 50000, 2, 5, true),
  ('d2080000-0000-0000-0000-00000000000c', 'd2070000-0000-0000-0000-000000000001', 'CART-C', '{L}', 50000, 9, 5, false),
  ('d2080000-0000-0000-0000-00000000000d', 'd2070000-0000-0000-0000-000000000001', 'CART-D', '{XL}', 50000, 0, 5, true),
  ('d2080000-0000-0000-0000-0000000000ee', 'd2070000-0000-0000-0000-000000000002', 'CART-U', '{}', 50000, 9, 5, true);
insert into public.product_variants (id, product_id, sku, option_values, price_minor, stock_on_hand)
select ('d2080000-0000-0000-0001-' || lpad(g::text, 12, '0'))::uuid, 'd2070000-0000-0000-0000-000000000003',
  'CART-M' || g, array['m' || g], 1000, 5
from generate_series(1, 51) g;

create function pg_temp.affected(p_sql text) returns integer language plpgsql as $$
declare n integer; begin execute p_sql; get diagnostics n = row_count; return n; end $$;

create function pg_temp.quantities(p_cart jsonb) returns text language sql as $$
  select string_agg(l ->> 'variant_id' || '=' || (l ->> 'quantity'), ' ' order by l ->> 'variant_id')
  from jsonb_array_elements(p_cart -> 'lines') l
$$;

-- ---------------------------------------------------------------------------
-- Guests: quote_cart
-- ---------------------------------------------------------------------------
set local role anon;

select is(
  (select array_agg(l ->> 'status' order by o) from jsonb_array_elements(public.quote_cart('[
    {"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 3},
    {"variant_id": "d2080000-0000-0000-0000-00000000000b", "quantity": 4},
    {"variant_id": "d2080000-0000-0000-0000-00000000000c", "quantity": 1},
    {"variant_id": "d2080000-0000-0000-0000-00000000000d", "quantity": 1},
    {"variant_id": "d2080000-0000-0000-0000-0000000000ee", "quantity": 1}]') -> 'lines') with ordinality t(l, o)),
  array['ok', 'quantity_reduced', 'unavailable', 'out_of_stock', 'unavailable'],
  'each line gets its status');
select results_eq(
  $$ select (q ->> 'subtotal_minor')::bigint, (q ->> 'item_count')::integer, q -> 'total_minor'
     from (select public.quote_cart('[
       {"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 3},
       {"variant_id": "d2080000-0000-0000-0000-00000000000b", "quantity": 4},
       {"variant_id": "d2080000-0000-0000-0000-00000000000d", "quantity": 1}]') q) x $$,
  $$ values (400000::bigint, 5, 'null'::jsonb) $$,
  'only purchasable units count, at the reduced quantity; no city, no total');
select is(
  public.quote_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000c", "quantity": 1}]') #> '{lines,0,product}',
  'null'::jsonb, 'an unavailable line reveals no product');
select results_eq(
  $$ select (q #>> '{delivery,charged_fee_minor}')::bigint, (q ->> 'total_minor')::bigint
     from (select public.quote_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 1}]',
       'd2030000-0000-0000-0000-000000000001') q) x $$,
  $$ values (20000::bigint, 120000::bigint) $$, 'a city adds its delivery fee');
select results_eq(
  $$ select (q #>> '{delivery,charged_fee_minor}')::bigint, (q ->> 'total_minor')::bigint
     from (select public.quote_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 5}]',
       'd2030000-0000-0000-0000-000000000001') q) x $$,
  $$ values (0::bigint, 500000::bigint) $$, 'delivery is free at the threshold');
select is(public.quote_cart('[]') -> 'lines', '[]'::jsonb, 'an empty cart quotes empty');

select throws_ok($$ select public.quote_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": null}]') $$,
  '22023', null, 'a null quantity is refused');
select throws_ok($$ select public.quote_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a"}]') $$,
  '22023', null, 'a missing quantity is refused');
select throws_ok($$ select public.quote_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 1.5}]') $$,
  '22023', null, 'a fractional quantity is refused');
select throws_ok($$ select public.quote_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 0}]') $$,
  '22023', null, 'a zero quantity is refused');
select throws_ok($$ select public.quote_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 11}]') $$,
  '22023', null, 'a quantity above 10 is refused');
select throws_ok($$ select public.quote_cart('[{"variant_id": "nope", "quantity": 1}]') $$,
  '22023', null, 'a malformed variant id is refused');
select throws_ok($$ select public.quote_cart('[{"quantity": 1}]') $$, '22023', null, 'a missing variant id is refused');
select throws_ok($$ select public.quote_cart('[
    {"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 1},
    {"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 2}]') $$,
  '22023', null, 'a repeated variant is refused');
select throws_ok(
  $$ select public.quote_cart((select jsonb_agg(jsonb_build_object('variant_id', gen_random_uuid(), 'quantity', 1))
       from generate_series(1, 51))) $$,
  '22023', null, 'more than 50 lines are refused');
select throws_ok($$ select public.quote_cart('{"lines": []}') $$, '22023', null, 'lines must be an array');
select throws_ok($$ select public.quote_cart(null) $$, '22023', null, 'lines are required');

select throws_ok($$ select public.get_cart() $$, '42501', null, 'anon has no server cart');
select throws_ok($$ select public.cart_add('d2080000-0000-0000-0000-00000000000a') $$, '42501', null,
  'anon cannot add to a server cart');
select throws_ok($$ select variant_id from public.cart_items $$, '42501', null, 'anon cannot read carts');
reset role;

-- ---------------------------------------------------------------------------
-- Customer A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d2010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select is(public.cart_add('d2080000-0000-0000-0000-00000000000a', 8) #>> '{lines,0,quantity}', '5',
  'adding caps the line at the per-order limit');
select is(public.cart_add('d2080000-0000-0000-0000-00000000000a', 1) #>> '{lines,0,quantity}', '5',
  'adding to a full line keeps the cap');
select results_eq(
  $$ select user_id, added_price_minor from public.cart_items $$,
  $$ values ('d2010000-0000-0000-0000-000000000001'::uuid, 100000::bigint) $$,
  'the owner and added price are set by the server');
select throws_ok(
  $$ insert into public.cart_items (user_id, variant_id, quantity)
     values ('d2010000-0000-0000-0000-000000000002', 'd2080000-0000-0000-0000-00000000000b', 1) $$,
  '42501', null, 'a customer cannot add to someone else''s cart');
select throws_ok(
  $$ insert into public.cart_items (variant_id, quantity, added_price_minor)
     values ('d2080000-0000-0000-0000-00000000000b', 1, 1) $$,
  '42501', null, 'a customer cannot choose the added price');
select throws_ok($$ update public.cart_items set added_price_minor = 1 $$, '42501', null,
  'the added price cannot be changed');
select throws_ok($$ update public.cart_items set user_id = 'd2010000-0000-0000-0000-000000000002' $$, '42501', null,
  'a line cannot be given away');
select throws_ok($$ select public.cart_add('d2080000-0000-0000-0000-00000000000c') $$, 'EL008', null,
  'an inactive variant cannot be added');
select throws_ok($$ select public.cart_add('d2080000-0000-0000-0000-0000000000ee') $$, 'EL008', null,
  'a variant of an unlisted product cannot be added');
select throws_ok($$ select public.cart_add('d2080000-0000-0000-0000-00000000000b', 0) $$, '22023', null,
  'cart_add refuses a zero quantity');
select throws_ok($$ select public.cart_set_quantity('d2080000-0000-0000-0000-00000000000a', 11) $$, '22023', null,
  'cart_set_quantity refuses a quantity above 10');

select is(
  pg_temp.quantities(public.cart_set_quantity('d2080000-0000-0000-0000-00000000000a', 2)),
  'd2080000-0000-0000-0000-00000000000a=2', 'cart_set_quantity sets the quantity');

reset role;
update public.product_variants set price_minor = 120000 where id = 'd2080000-0000-0000-0000-00000000000a';
set local role authenticated;
select results_eq(
  $$ select (c #>> '{lines,0,added_price_minor}')::bigint, (c #>> '{lines,0,unit_price_minor}')::bigint
     from (select public.get_cart() c) x $$,
  $$ values (100000::bigint, 120000::bigint) $$, 'the cart shows the added and the current price');

select is(
  pg_temp.quantities(public.merge_cart('[
    {"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 4},
    {"variant_id": "d2080000-0000-0000-0000-00000000000b", "quantity": 1},
    {"variant_id": "d2080000-0000-0000-0000-0000000000ee", "quantity": 1}]')),
  'd2080000-0000-0000-0000-00000000000a=4 d2080000-0000-0000-0000-00000000000b=1',
  'merge keeps the larger quantity and skips unavailable lines');
select is(
  pg_temp.quantities(public.merge_cart('[
    {"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 4},
    {"variant_id": "d2080000-0000-0000-0000-00000000000b", "quantity": 1},
    {"variant_id": "d2080000-0000-0000-0000-0000000000ee", "quantity": 1}]')),
  'd2080000-0000-0000-0000-00000000000a=4 d2080000-0000-0000-0000-00000000000b=1',
  'repeating the merge changes nothing');
select is(
  pg_temp.quantities(public.merge_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 1}]')),
  'd2080000-0000-0000-0000-00000000000a=4 d2080000-0000-0000-0000-00000000000b=1',
  'a smaller guest quantity never lowers the account''s');
select throws_ok($$ select public.merge_cart('[{"variant_id": "d2080000-0000-0000-0000-00000000000a"}]') $$,
  '22023', null, 'merge validates lines like quote_cart');
reset role;

-- ---------------------------------------------------------------------------
-- Other callers
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d2010000-0000-0000-0000-000000000002", "role": "authenticated"}', true);
select is((select count(*)::integer from public.cart_items), 0, 'another buyer cannot read the lines');
select is(public.get_cart() -> 'lines', '[]'::jsonb, '... and has an empty cart');
select is(pg_temp.affected($$ update public.cart_items set quantity = 1 $$), 0, '... and cannot change the lines');
select is(pg_temp.affected($$ delete from public.cart_items $$), 0, '... nor remove them');

select set_config('request.jwt.claims', '{"sub": "d2010000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
select throws_ok($$ select public.cart_add('d2080000-0000-0000-0000-00000000000a') $$, '42501', null,
  'a vendor cannot use a cart');
reset role;

-- ---------------------------------------------------------------------------
-- The 50-line limit (A has 2 lines)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d2010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select lives_ok(
  $$ select public.cart_add(id) from public.product_variants where sku ~ '^CART-M([1-9]|[1-3][0-9]|4[0-8])$' $$,
  '48 more lines fill the cart to 50');
select throws_ok($$ select public.cart_add('d2080000-0000-0000-0001-000000000049') $$, 'EL009', null,
  'the 51st line is refused');
select lives_ok($$ select public.cart_add('d2080000-0000-0000-0000-00000000000b') $$,
  'an existing line can still grow');
select is(
  (public.merge_cart('[{"variant_id": "d2080000-0000-0000-0001-000000000050", "quantity": 1}]') -> 'lines')
    @> '[{"variant_id": "d2080000-0000-0000-0001-000000000050"}]',
  false, 'merge skips lines that do not fit');
select is((select count(*)::integer from public.cart_items), 50, 'the cart holds 50 lines');
reset role;

select has_trigger('public', 'cart_items', 'cart_items_before_delete',
  'removals take the buyer''s cart lock, like every other cart write');

-- C's line is written with triggers off, so C holds no cart lock until the removal takes it.
create function pg_temp.holds_cart_lock(p_user uuid) returns boolean language sql as $$
  select exists (
    select 1 from pg_locks l
    where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.objsubid = 1 and l.granted
      and ((l.classid::bigint << 32) | l.objid::bigint) = hashtextextended('cart:' || p_user::text, 0)
  )
$$;
insert into auth.users (id, email, raw_user_meta_data) values
  ('d2010000-0000-0000-0000-000000000004', 'cart-c@test.local', '{"full_name": "Cart C", "account_type": "customer"}');
set local session_replication_role = replica;
insert into public.cart_items (user_id, variant_id, quantity, added_price_minor)
values ('d2010000-0000-0000-0000-000000000004', 'd2080000-0000-0000-0000-00000000000a', 1, 100000);
set local session_replication_role = origin;
select ok(not pg_temp.holds_cart_lock('d2010000-0000-0000-0000-000000000004'), 'C holds no cart lock yet');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d2010000-0000-0000-0000-000000000004", "role": "authenticated"}', true);
select is(pg_temp.affected($$ delete from public.cart_items $$), 1, 'C removes the line');
reset role;
select ok(pg_temp.holds_cart_lock('d2010000-0000-0000-0000-000000000004'), '... and the removal took C''s cart lock');

-- Superuser rights bypass RLS, as place_order's definer rights do: price_cart must hide these itself.
select is(
  (select array_agg(l ->> 'status' order by o) from jsonb_array_elements(private.price_cart('[
    {"variant_id": "d2080000-0000-0000-0000-00000000000a", "quantity": 1},
    {"variant_id": "d2080000-0000-0000-0000-00000000000c", "quantity": 1},
    {"variant_id": "d2080000-0000-0000-0000-0000000000ee", "quantity": 1}]', null) -> 'lines') with ordinality t(l, o)),
  array['ok', 'unavailable', 'unavailable'],
  'price_cart treats inactive variants and unlisted products as unavailable without RLS');

select * from finish();
rollback;
