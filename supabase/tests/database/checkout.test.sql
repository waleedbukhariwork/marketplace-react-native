-- pgTAP: checkout_quote blockers, every place_order refusal, idempotent repeats, read isolation
-- and the immutability of order history.
begin;

create extension if not exists pgtap with schema extensions;

select plan(71);

-- ---------------------------------------------------------------------------
-- Fixtures (superuser)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('d4010000-0000-0000-0000-000000000001', 'co-a@test.local', '{"full_name": "Checkout A", "account_type": "customer"}'),
  ('d4010000-0000-0000-0000-000000000002', 'co-b@test.local', '{"full_name": "Checkout B", "account_type": "customer"}'),
  ('d4010000-0000-0000-0000-000000000003', 'co-v1@test.local', '{"full_name": "Checkout V1", "account_type": "vendor"}'),
  ('d4010000-0000-0000-0000-000000000004', 'co-v2@test.local', '{"full_name": "Checkout V2", "account_type": "vendor"}');
insert into public.delivery_zones (id, key, fee_minor, free_over_minor, min_days, max_days) values
  ('d4020000-0000-0000-0000-000000000001', 'co_test_zone', 20000, null, 2, 4);
insert into public.cities (id, name, province, zone_id, cod_available) values
  ('d4030000-0000-0000-0000-000000000001', 'Cotown', 'Punjab', 'd4020000-0000-0000-0000-000000000001', true),
  ('d4030000-0000-0000-0000-000000000002', 'Conocod', 'Punjab', 'd4020000-0000-0000-0000-000000000001', false),
  ('d4030000-0000-0000-0000-000000000003', 'Coclosing', 'Punjab', 'd4020000-0000-0000-0000-000000000001', true);
insert into public.stores (id, owner_id, store_name, slug, status) values
  ('d4040000-0000-0000-0000-000000000001', 'd4010000-0000-0000-0000-000000000003', 'Checkout One', 'co-one', 'active'),
  ('d4040000-0000-0000-0000-000000000002', 'd4010000-0000-0000-0000-000000000004', '  Padded Store  ', 'co-padded', 'active');
insert into public.categories (id, parent_id, slug, name) values
  ('d4050000-0000-0000-0000-000000000001', null, 'co-test', 'Checkout test');
insert into public.products (id, store_id, category_id, slug, title, status) values
  ('d4070000-0000-0000-0000-000000000001', 'd4040000-0000-0000-0000-000000000001',
    'd4050000-0000-0000-0000-000000000001', 'co-one-product', 'Checkout one product', 'active'),
  ('d4070000-0000-0000-0000-000000000002', 'd4040000-0000-0000-0000-000000000002',
    'd4050000-0000-0000-0000-000000000001', 'co-two-product', 'Checkout two product', 'active'),
  ('d4070000-0000-0000-0000-000000000003', 'd4040000-0000-0000-0000-000000000001',
    'd4050000-0000-0000-0000-000000000001', 'co-pricey', 'Checkout pricey product', 'active');
insert into public.product_variants (id, product_id, sku, price_minor, stock_on_hand, max_per_order) values
  ('d4080000-0000-0000-0000-000000000001', 'd4070000-0000-0000-0000-000000000001', 'CO-1', 100000, 10, 5),
  ('d4080000-0000-0000-0000-000000000002', 'd4070000-0000-0000-0000-000000000002', 'CO-2', 50000, 10, 5),
  ('d4080000-0000-0000-0000-000000000003', 'd4070000-0000-0000-0000-000000000003', 'CO-3', 60000000, 5, 1);
-- CO-1 has its own image after the product's; product two has only a product image.
insert into public.product_images (product_id, variant_id, storage_key, position, width, height, alt_text) values
  ('d4070000-0000-0000-0000-000000000001', null, 'test/co-1-product', 0, 10, 10, 'Front'),
  ('d4070000-0000-0000-0000-000000000001', 'd4080000-0000-0000-0000-000000000001', 'test/co-1-variant', 1, 10, 10, 'Variant'),
  ('d4070000-0000-0000-0000-000000000002', null, 'test/co-2-product', 0, 10, 10, 'Front');
insert into public.addresses (id, user_id, recipient_name, phone_e164, city_id, area, street) values
  ('d40b0000-0000-0000-0000-000000000001', 'd4010000-0000-0000-0000-000000000001', 'Buyer A', '+923001234567',
    'd4030000-0000-0000-0000-000000000001', 'Model Town', 'Street 1'),
  ('d40b0000-0000-0000-0000-000000000002', 'd4010000-0000-0000-0000-000000000001', 'Buyer A', '+923001234567',
    'd4030000-0000-0000-0000-000000000002', 'Model Town', 'Street 2'),
  ('d40b0000-0000-0000-0000-000000000003', 'd4010000-0000-0000-0000-000000000001', 'Buyer A', '+923001234567',
    'd4030000-0000-0000-0000-000000000003', 'Model Town', 'Street 3'),
  ('d40b0000-0000-0000-0000-000000000004', 'd4010000-0000-0000-0000-000000000002', 'Buyer B', '+923001234568',
    'd4030000-0000-0000-0000-000000000001', 'Model Town', 'Street 4');
update public.cities set is_active = false where id = 'd4030000-0000-0000-0000-000000000003';

create function pg_temp.total(p_address uuid) returns bigint language sql as $$
  select (public.checkout_quote(p_address) #>> '{cart,total_minor}')::bigint
$$;

-- SQLSTATE and DETAIL of a refused placement (rolled back to before the call), or 'placed'.
create function pg_temp.place(p_key uuid, p_address uuid, p_total bigint) returns text language plpgsql as $$
declare v_state text; v_detail text;
begin
  perform public.place_order(p_key, p_address, p_total);
  return 'placed';
exception when others then
  get stacked diagnostics v_state = returned_sqlstate, v_detail = pg_exception_detail;
  return v_state || coalesce(':' || nullif(v_detail, ''), '');
end $$;

-- ---------------------------------------------------------------------------
-- Quotes and refusals before any order
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d4010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select is(public.checkout_quote('d40b0000-0000-0000-0000-000000000004'), null, 'no quote for another buyer''s address');
select is(public.checkout_quote('d40b0000-0000-0000-0000-000000000003'), null, 'no quote for an unserved city');
select is(public.checkout_quote(gen_random_uuid()), null, 'no quote for an unknown address');
select is(public.checkout_quote(null), null, 'no quote without an address');
select is(public.checkout_quote('d40b0000-0000-0000-0000-000000000001') ->> 'blocker', 'empty_cart', 'an empty cart blocks');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000001', 0),
  'EL011', 'an empty cart is EL011');

select lives_ok($$ select public.cart_add('d4080000-0000-0000-0000-000000000001', 2) $$, 'two from store one');
select lives_ok($$ select public.cart_add('d4080000-0000-0000-0000-000000000002', 1) $$, 'one from the padded store');

select results_eq(
  $$ select (q ->> 'can_place')::boolean, jsonb_array_length(q -> 'packages'),
       (q #>> '{packages,0,delivery_fee_minor}')::bigint, (q #>> '{packages,1,delivery_fee_minor}')::bigint,
       (q #>> '{cart,total_minor}')::bigint
     from (select public.checkout_quote('d40b0000-0000-0000-0000-000000000001') q) x $$,
  $$ values (true, 2, 20000::bigint, 0::bigint, 270000::bigint) $$,
  'one package per store; the fee is charged once, on the first');
select is(public.checkout_quote('d40b0000-0000-0000-0000-000000000002') ->> 'blocker', 'cod_unavailable',
  'a city without cash on delivery blocks');

select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000002', 270000),
  'EL005:cod_unavailable', 'placing there is EL005');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000003', 270000),
  'EL005', 'an unserved city is EL005');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000004', 270000),
  'EL005', 'another buyer''s address is EL005');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000001', 269999),
  'EL001', 'a total other than the quote is EL001');
select is(pg_temp.place(null, 'd40b0000-0000-0000-0000-000000000001', 270000), '22023', 'a key is required');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000001', -1),
  '22023', 'a negative total is refused');

-- ---------------------------------------------------------------------------
-- Placing, and repeating the request
-- ---------------------------------------------------------------------------
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000001', 270000),
  'placed', 'the confirmed total places the order');
select results_eq(
  $$ select store_name, subtotal_minor, delivery_fee_minor, cod_amount_minor, status::text from public.orders order by store_name $$,
  $$ values ('Checkout One', 200000::bigint, 20000::bigint, 220000::bigint, 'placed'),
            ('Padded Store', 50000::bigint, 0::bigint, 50000::bigint, 'placed') $$,
  'one order per store, with the trimmed store name and the fee on the first package');
select is((select count(*)::integer from public.order_items), 2, 'each order has its items');
select results_eq(
  $$ select o.store_name, i.title, i.unit_price_minor, i.quantity, i.line_total_minor, i.image_key
     from public.order_items i join public.orders o on o.id = i.order_id order by i.title $$,
  $$ values ('Checkout One', 'Checkout one product', 100000::bigint, 2::smallint, 200000::bigint, 'test/co-1-variant'),
            ('Padded Store', 'Checkout two product', 50000::bigint, 1::smallint, 50000::bigint, 'test/co-2-product') $$,
  'items snapshot title, unit price, quantity and the ordered variant''s image (else the product''s)');
select results_eq(
  $$ select sold_count from public.products where slug in ('co-one-product', 'co-two-product') order by slug $$,
  $$ values (2), (1) $$, 'each product''s sold count grows by the units placed');
select is((select count(*)::integer from public.order_status_events where status = 'placed'), 2,
  'each order has a placed event');
select is((select count(*)::integer from public.cart_items), 0, 'ordered lines leave the cart');
select is(
  public.place_order('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000001', 270000) ->> 'id',
  (select id::text from public.checkouts), 'repeating the request returns the same checkout');
select is((select count(*)::integer from public.orders), 2, '... and places nothing new');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000001', 999),
  'EL012', 'the same key with another total is EL012');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000001', 'd40b0000-0000-0000-0000-000000000002', 270000),
  'EL012', 'the same key with another address is EL012');
reset role;

select results_eq(
  $$ select stock_on_hand from public.product_variants where sku in ('CO-1', 'CO-2') order by sku $$,
  $$ values (8), (9) $$, 'stock was taken exactly once');

-- ---------------------------------------------------------------------------
-- A price change between quote and placement
-- ---------------------------------------------------------------------------
set local role authenticated;
select lives_ok($$ select public.cart_add('d4080000-0000-0000-0000-000000000001') $$, 'one more from store one');
select set_config('test.quoted_total', pg_temp.total('d40b0000-0000-0000-0000-000000000001')::text, true);
reset role;
update public.product_variants set price_minor = 100500 where id = 'd4080000-0000-0000-0000-000000000001';
set local role authenticated;
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000007', 'd40b0000-0000-0000-0000-000000000001',
    current_setting('test.quoted_total')::bigint),
  'EL001', 'a price that changed after the quote is EL001');
select lives_ok($$ select public.cart_set_quantity('d4080000-0000-0000-0000-000000000001', 0) $$, 'remove it');
reset role;
update public.product_variants set price_minor = 100000 where id = 'd4080000-0000-0000-0000-000000000001';

-- ---------------------------------------------------------------------------
-- Line refusals (each with the variant id in DETAIL)
-- ---------------------------------------------------------------------------
set local role authenticated;
select lives_ok($$ select public.cart_add('d4080000-0000-0000-0000-000000000002', 3) $$, 'three from the padded store');
reset role;

update public.products set status = 'draft' where id = 'd4070000-0000-0000-0000-000000000002';
set local role authenticated;
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000002', 'd40b0000-0000-0000-0000-000000000001', 0),
  'EL008:d4080000-0000-0000-0000-000000000002', 'a line no longer sold is EL008');
reset role;
update public.products set status = 'active' where id = 'd4070000-0000-0000-0000-000000000002';

update public.product_variants set stock_on_hand = 2 where id = 'd4080000-0000-0000-0000-000000000002';
set local role authenticated;
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000002', 'd40b0000-0000-0000-0000-000000000001', 0),
  'EL002:d4080000-0000-0000-0000-000000000002', 'a line short of stock is EL002');
reset role;
update public.product_variants set stock_on_hand = 9, max_per_order = 2 where id = 'd4080000-0000-0000-0000-000000000002';

set local role authenticated;
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000002', 'd40b0000-0000-0000-0000-000000000001', 0),
  'EL003:d4080000-0000-0000-0000-000000000002', 'a line over the per-order limit is EL003');
select is(public.checkout_quote('d40b0000-0000-0000-0000-000000000001') ->> 'blocker', 'lines_need_attention',
  'the quote asks the buyer to fix the line');
select lives_ok($$ select public.cart_set_quantity('d4080000-0000-0000-0000-000000000002', 0) $$, 'remove the line');

-- ---------------------------------------------------------------------------
-- Cash-on-delivery limits
-- ---------------------------------------------------------------------------
select lives_ok($$ select public.cart_add('d4080000-0000-0000-0000-000000000003') $$, 'a very expensive item');
select is(public.checkout_quote('d40b0000-0000-0000-0000-000000000001') ->> 'blocker', 'cod_total_limit',
  'a total above the cash-on-delivery limit blocks');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000003', 'd40b0000-0000-0000-0000-000000000001',
    pg_temp.total('d40b0000-0000-0000-0000-000000000001')),
  'EL004:cod_total_limit', 'placing it is EL004');
select lives_ok($$ select public.cart_set_quantity('d4080000-0000-0000-0000-000000000003', 0) $$, 'remove it');

select lives_ok($$ select public.cart_add('d4080000-0000-0000-0000-000000000001') $$, 'a second order');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000004', 'd40b0000-0000-0000-0000-000000000001',
  pg_temp.total('d40b0000-0000-0000-0000-000000000001')), 'placed', 'two open checkouts');
select lives_ok($$ select public.cart_add('d4080000-0000-0000-0000-000000000001') $$, 'a third order');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000005', 'd40b0000-0000-0000-0000-000000000001',
  pg_temp.total('d40b0000-0000-0000-0000-000000000001')), 'placed', 'three open checkouts');
select lives_ok($$ select public.cart_add('d4080000-0000-0000-0000-000000000001') $$, 'a fourth order');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000006', 'd40b0000-0000-0000-0000-000000000001',
    pg_temp.total('d40b0000-0000-0000-0000-000000000001')),
  'EL004:cod_open_limit', 'a fourth open checkout is EL004');
reset role;
update public.orders set status = 'delivered'
where checkout_id = (select id from public.checkouts where idempotency_key = 'd40c0000-0000-0000-0000-000000000001');
set local role authenticated;
select is((public.checkout_quote('d40b0000-0000-0000-0000-000000000001') #>> '{payment,open_cod_checkouts}')::integer, 2,
  'a delivered checkout frees its cash-on-delivery slot');
select is(pg_temp.place('d40c0000-0000-0000-0000-000000000006', 'd40b0000-0000-0000-0000-000000000001',
    pg_temp.total('d40b0000-0000-0000-0000-000000000001')),
  'placed', '... so the refused order can now be placed with the same key');
reset role;
update public.orders set status = 'cancelled'
where checkout_id = (select id from public.checkouts where idempotency_key = 'd40c0000-0000-0000-0000-000000000004');
set local role authenticated;
select is((public.checkout_quote('d40b0000-0000-0000-0000-000000000001') #>> '{payment,open_cod_checkouts}')::integer, 2,
  'a cancelled checkout frees its slot too');

select throws_ok($$ insert into public.orders (checkout_id, store_id) select id, id from public.checkouts $$,
  '42501', null, 'a buyer cannot insert orders');
select throws_ok($$ update public.orders set status = 'delivered' $$, '42501', null, 'a buyer cannot change orders');
select throws_ok($$ delete from public.checkouts $$, '42501', null, 'a buyer cannot delete checkouts');
reset role;

-- ---------------------------------------------------------------------------
-- Other callers
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d4010000-0000-0000-0000-000000000002", "role": "authenticated"}', true);
select results_eq(
  $$ select (select count(*)::integer from public.checkouts), (select count(*)::integer from public.orders),
       (select count(*)::integer from public.order_items), (select count(*)::integer from public.order_status_events) $$,
  $$ values (0, 0, 0, 0) $$, 'another buyer reads none of the checkouts, orders, items or events');
select is(public.get_checkout((select id from public.checkouts limit 1)), null,
  'get_checkout returns nothing for someone else''s checkout');

select set_config('request.jwt.claims', '{"sub": "d4010000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
select is(pg_temp.place(gen_random_uuid(), 'd40b0000-0000-0000-0000-000000000001', 0), '42501',
  'a vendor cannot place orders');
reset role;

set local role anon;
select throws_ok($$ select public.place_order(gen_random_uuid(), gen_random_uuid(), 0) $$, '42501', null,
  'anon cannot place orders');
reset role;

-- ---------------------------------------------------------------------------
-- History is immutable, also for trusted code
-- ---------------------------------------------------------------------------
select throws_ok($$ update public.orders set subtotal_minor = subtotal_minor + 1 $$, '42501', null,
  'an order''s amounts cannot change');
select lives_ok($$ update public.orders set status = 'confirmed' where store_name = 'Padded Store' $$,
  'an order''s status can change');
select throws_ok($$ update public.orders set store_name = 'Renamed' $$, '42501', null,
  'an order''s store snapshot cannot change');
update public.orders set status = 'packed', updated_at = '2000-01-01T00:00:00Z' where store_name = 'Padded Store';
select is((select bool_and(updated_at = now()) from public.orders where store_name = 'Padded Store'), true,
  'a status change sets updated_at, whatever the writer sends');
select throws_ok($$ delete from public.orders $$, '42501', null, 'orders cannot be deleted');
select throws_ok($$ update public.checkouts set total_minor = total_minor $$, '42501', null, 'checkouts cannot change');
select throws_ok($$ delete from public.checkouts $$, '42501', null, 'checkouts cannot be deleted');
select throws_ok($$ update public.order_items set quantity = quantity $$, '42501', null, 'order items cannot change');
select throws_ok($$ delete from public.order_status_events $$, '42501', null, 'status events cannot be deleted');
select throws_ok($$ truncate public.order_status_events $$, '42501', null, 'status events cannot be truncated');
select throws_ok($$ truncate public.order_items $$, '42501', null, 'order items cannot be truncated');
select throws_ok($$ truncate public.checkouts cascade $$, '42501', null, 'checkouts and orders cannot be truncated');
select has_trigger('public', 'orders', 'orders_never_truncated', 'orders refuse truncation themselves');
select has_trigger('public', 'checkouts', 'checkouts_never_truncated', 'checkouts refuse truncation themselves');

select * from finish();
rollback;
