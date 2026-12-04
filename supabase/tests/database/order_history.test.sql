-- pgTAP: list_orders (status groups, paging, cursors), get_order and order_counts, with read
-- isolation between buyers, vendors and anon.
begin;

create extension if not exists pgtap with schema extensions;

select plan(29);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d5010000-0000-0000-0000-000000000001', 'oh-a@test.local', '{"full_name": "History A", "account_type": "customer"}'),
  ('d5010000-0000-0000-0000-000000000002', 'oh-b@test.local', '{"full_name": "History B", "account_type": "customer"}'),
  ('d5010000-0000-0000-0000-000000000003', 'oh-v@test.local', '{"full_name": "History V", "account_type": "vendor"}');
insert into public.stores (id, owner_id, store_name, slug, status) values
  ('d5040000-0000-0000-0000-000000000001', 'd5010000-0000-0000-0000-000000000003', 'History Store', 'oh-store', 'active');
insert into public.categories (id, parent_id, slug, name) values
  ('d5050000-0000-0000-0000-000000000001', null, 'oh-test', 'History test');
insert into public.products (id, store_id, category_id, slug, title, status) values
  ('d5070000-0000-0000-0000-000000000001', 'd5040000-0000-0000-0000-000000000001',
    'd5050000-0000-0000-0000-000000000001', 'oh-phone', 'History phone', 'active'),
  ('d5070000-0000-0000-0000-000000000002', 'd5040000-0000-0000-0000-000000000001',
    'd5050000-0000-0000-0000-000000000001', 'oh-case', 'History case', 'active');
insert into public.product_variants (id, product_id, sku, price_minor, stock_on_hand) values
  ('d5080000-0000-0000-0000-000000000001', 'd5070000-0000-0000-0000-000000000001', 'OH-1', 100000, 10),
  ('d5080000-0000-0000-0000-000000000002', 'd5070000-0000-0000-0000-000000000002', 'OH-2', 5000, 10);

-- Buyer A has one order in each status, in enum order, a day apart; the last two share a time.
insert into public.checkouts (
  id, user_id, idempotency_key, address_id, address_snapshot, subtotal_minor, delivery_fee_minor,
  total_minor
)
select
  ('d50a0000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid,
  'd5010000-0000-0000-0000-000000000001',
  gen_random_uuid(),
  'd50b0000-0000-0000-0000-000000000001',
  jsonb_build_object(
    'id', 'd50b0000-0000-0000-0000-000000000001', 'label', 'home', 'recipient_name', 'Buyer A',
    'phone_e164', '+923001234567', 'area', 'Model Town', 'street', 'Street 1', 'landmark', null,
    'postal_code', null, 'country_code', 'PK',
    'city', jsonb_build_object('id', 'd5030000-0000-0000-0000-000000000001', 'name', 'Lahore', 'province', 'Punjab')
  ),
  100000 * g, 20000, 100000 * g + 20000
from generate_series(1, 9) g;
insert into public.checkouts (
  id, user_id, idempotency_key, address_id, address_snapshot, subtotal_minor, delivery_fee_minor,
  total_minor
) values (
  'd50a0000-0000-0000-0000-0000000000b1', 'd5010000-0000-0000-0000-000000000002', gen_random_uuid(),
  'd50b0000-0000-0000-0000-000000000002', '{"recipient_name": "Buyer B"}', 100000, 0, 100000
);

insert into public.orders (
  id, checkout_id, user_id, store_id, store_name, number, status, subtotal_minor,
  delivery_fee_minor, cod_amount_minor, delivery_min_date, delivery_max_date, placed_at
)
select
  ('d5090000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid,
  ('d50a0000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid,
  'd5010000-0000-0000-0000-000000000001',
  'd5040000-0000-0000-0000-000000000001',
  'History Store',
  'EL-TEST-' || lpad(g::text, 4, '0'),
  (enum_range(null::public.order_status))[g],
  100000 * g, 20000, 100000 * g + 20000,
  date '2026-11-01' + least(g, 8) + 2,
  date '2026-11-01' + least(g, 8) + 4,
  timestamptz '2026-11-01 07:00:00+00' + make_interval(days => least(g, 8))
from generate_series(1, 9) g;
insert into public.orders (
  id, checkout_id, user_id, store_id, store_name, number, subtotal_minor, delivery_fee_minor,
  cod_amount_minor, delivery_min_date, delivery_max_date
) values (
  'd5090000-0000-0000-0000-0000000000b1', 'd50a0000-0000-0000-0000-0000000000b1',
  'd5010000-0000-0000-0000-000000000002', 'd5040000-0000-0000-0000-000000000001', 'History Store',
  'EL-TEST-0B01', 100000, 0, 100000, date '2026-11-20', date '2026-11-22'
);

insert into public.order_items (
  order_id, product_id, variant_id, title, image_key, warranty_type, warranty_months,
  unit_price_minor, quantity, line_total_minor
)
select o.id, 'd5070000-0000-0000-0000-000000000001', 'd5080000-0000-0000-0000-000000000001',
  'History phone', 'test/history-phone', 'none', 0,
  case when o.number = 'EL-TEST-0004' then 390000 else o.subtotal_minor end, 1,
  case when o.number = 'EL-TEST-0004' then 390000 else o.subtotal_minor end
from public.orders o
where o.store_id = 'd5040000-0000-0000-0000-000000000001';
insert into public.order_items (
  order_id, product_id, variant_id, title, image_key, warranty_type, warranty_months,
  unit_price_minor, quantity, line_total_minor
) values (
  'd5090000-0000-0000-0000-000000000004', 'd5070000-0000-0000-0000-000000000002',
  'd5080000-0000-0000-0000-000000000002', 'History case', null, 'none', 0, 5000, 2, 10000
);

-- 20:00 UTC is the next calendar day in Pakistan.
insert into public.order_status_events (order_id, status, actor, created_at) values
  ('d5090000-0000-0000-0000-000000000004', 'placed', 'system', '2026-11-05 07:00:00+00'),
  ('d5090000-0000-0000-0000-000000000004', 'confirmed', 'seller', '2026-11-05 09:00:00+00'),
  ('d5090000-0000-0000-0000-000000000004', 'packed', 'seller', '2026-11-06 09:00:00+00'),
  ('d5090000-0000-0000-0000-000000000004', 'shipped', 'seller', '2026-11-06 20:00:00+00');

create function pg_temp.numbers(p_page jsonb) returns text[] language sql as $$
  select coalesce(array_agg(i ->> 'number' order by n), '{}')
  from jsonb_array_elements(p_page -> 'items') with ordinality as x(i, n)
$$;

-- Every page of one filter: the page count and the order numbers in the order received.
create function pg_temp.walk(p_group text, p_limit integer) returns jsonb language plpgsql as $$
declare v_page jsonb; v_cursor text; v_numbers text[] := '{}'; v_pages integer := 0;
begin
  loop
    v_page := public.list_orders(p_group, v_cursor, p_limit);
    v_pages := v_pages + 1;
    v_numbers := v_numbers || pg_temp.numbers(v_page);
    v_cursor := v_page ->> 'next_cursor';
    exit when v_cursor is null;
  end loop;
  return jsonb_build_object('pages', v_pages, 'numbers', to_jsonb(v_numbers));
end $$;

create function pg_temp.state(p_sql text) returns text language plpgsql as $$
declare v_state text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics v_state = returned_sqlstate;
  return v_state;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d5010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select is(pg_temp.numbers(public.list_orders()),
  array['EL-TEST-0009', 'EL-TEST-0008', 'EL-TEST-0007', 'EL-TEST-0006', 'EL-TEST-0005',
    'EL-TEST-0004', 'EL-TEST-0003', 'EL-TEST-0002', 'EL-TEST-0001'],
  'the buyer sees only their own orders, newest first, ties broken by id');
select is(pg_temp.numbers(public.list_orders('processing')),
  array['EL-TEST-0003', 'EL-TEST-0002', 'EL-TEST-0001'], 'processing is placed, confirmed and packed');
select is(pg_temp.numbers(public.list_orders('on_the_way')),
  array['EL-TEST-0005', 'EL-TEST-0004'], 'on the way is shipped and out for delivery');
select is(pg_temp.numbers(public.list_orders('delivered')), array['EL-TEST-0006'], 'delivered is delivered');
select is(pg_temp.numbers(public.list_orders('cancelled')),
  array['EL-TEST-0009', 'EL-TEST-0008', 'EL-TEST-0007'], 'cancelled is cancelled, delivery failed and returned');
select is(
  (select array_agg(distinct i ->> 'status_group') from jsonb_array_elements(public.list_orders('on_the_way') -> 'items') i),
  array['on_the_way'], 'each row names its group');

select is(
  (select i from jsonb_array_elements(public.list_orders('on_the_way') -> 'items') i
   where i ->> 'number' = 'EL-TEST-0004'),
  jsonb_build_object(
    'id', 'd5090000-0000-0000-0000-000000000004',
    'number', 'EL-TEST-0004',
    'status', 'shipped',
    'status_group', 'on_the_way',
    'store', jsonb_build_object('id', 'd5040000-0000-0000-0000-000000000001', 'name', 'History Store'),
    'placed_on', '2026-11-05',
    'cod_amount_minor', 420000,
    'currency', 'PKR',
    'item_count', 3,
    'min_date', '2026-11-07',
    'max_date', '2026-11-09',
    'first_item', jsonb_build_object('title', 'History phone', 'image_key', 'test/history-phone')
  ),
  'a row has the store, dates, cash amount, unit count and its largest line');

select is(pg_temp.walk(null, 4),
  jsonb_build_object('pages', 3, 'numbers', to_jsonb(pg_temp.numbers(public.list_orders()))),
  'pages of 4 cover every order once, in order');
select is(pg_temp.walk('cancelled', 1),
  jsonb_build_object('pages', 3, 'numbers', to_jsonb(array['EL-TEST-0009', 'EL-TEST-0008', 'EL-TEST-0007'])),
  'a filtered list pages within its group, across a tie at a page edge');
select results_eq(
  $$ select jsonb_array_length(p -> 'items'), p ->> 'next_cursor' is not null
     from (select public.list_orders(null, null, 0) p) x $$,
  $$ values (1, true) $$, 'the limit is clamped to at least one row');

select is(pg_temp.state($$ select public.list_orders(null, 'garbage!') $$), 'EL100', 'a malformed cursor is EL100');
select is(pg_temp.state(format($$ select public.list_orders('delivered', %L) $$,
    public.list_orders('cancelled', null, 1) ->> 'next_cursor')),
  'EL100', 'a cursor from another filter is EL100');
select is(pg_temp.state($$ select public.list_orders('shipped') $$), '22023', 'an unknown group is 22023');

select is(public.order_counts(),
  '{"processing": 3, "on_the_way": 2, "delivered": 1, "cancelled": 3}'::jsonb, 'counts per group');

select results_eq(
  $$ select o ->> 'number', o ->> 'status_group', o ->> 'placed_on', o #>> '{address,recipient_name}',
       (o ->> 'subtotal_minor')::bigint, (o ->> 'delivery_fee_minor')::bigint,
       (o ->> 'cod_amount_minor')::bigint, o ->> 'payment_method'
     from (select public.get_order('d5090000-0000-0000-0000-000000000004') o) x $$,
  $$ values ('EL-TEST-0004', 'on_the_way', '2026-11-05', 'Buyer A', 400000::bigint, 20000::bigint,
       420000::bigint, 'cod') $$,
  'get_order returns the order with its amounts and delivery address snapshot');
select results_eq(
  $$ select i ->> 'title', (i ->> 'quantity')::integer, (i ->> 'line_total_minor')::bigint, i ->> 'image_key'
     from jsonb_array_elements(public.get_order('d5090000-0000-0000-0000-000000000004') -> 'items') i $$,
  $$ values ('History case', 2, 10000::bigint, null::text), ('History phone', 1, 390000::bigint, 'test/history-phone') $$,
  '... its items');
select is(public.get_order('d5090000-0000-0000-0000-000000000004') -> 'timeline',
  '[{"status": "placed", "on": "2026-11-05"}, {"status": "confirmed", "on": "2026-11-05"},
    {"status": "packed", "on": "2026-11-06"}, {"status": "shipped", "on": "2026-11-07"}]'::jsonb,
  '... and its timeline, oldest first, in Pakistan''s calendar');
select is(public.get_order(gen_random_uuid()), null, 'an unknown order is null');
select is(public.get_order('d5090000-0000-0000-0000-0000000000b1'), null, 'another buyer''s order is null');
reset role;

update public.products set title = 'History phone renamed' where id = 'd5070000-0000-0000-0000-000000000001';
set local role authenticated;
select is(
  public.get_order('d5090000-0000-0000-0000-000000000001') #>> '{items,0,title}', 'History phone',
  'items keep the title they were ordered with');

select set_config('request.jwt.claims', '{"sub": "d5010000-0000-0000-0000-000000000002", "role": "authenticated"}', true);
select is(pg_temp.numbers(public.list_orders()), array['EL-TEST-0B01'], 'another buyer sees only their order');
select is(public.order_counts(),
  '{"processing": 1, "on_the_way": 0, "delivered": 0, "cancelled": 0}'::jsonb, '... and counts only theirs');
select is(public.get_order('d5090000-0000-0000-0000-000000000004'), null, '... and cannot open buyer A''s');

select set_config('request.jwt.claims', '{"sub": "d5010000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
select is(public.list_orders() -> 'items', '[]'::jsonb, 'the vendor lists none of the buyers'' orders');
select is(public.order_counts(),
  '{"processing": 0, "on_the_way": 0, "delivered": 0, "cancelled": 0}'::jsonb, '... counts none');
select is(public.get_order('d5090000-0000-0000-0000-000000000004'), null, '... and opens none');
reset role;

set local role anon;
select throws_ok($$ select public.list_orders() $$, '42501', null, 'anon cannot call list_orders');
select throws_ok($$ select public.get_order('d5090000-0000-0000-0000-000000000004') $$, '42501', null,
  'anon cannot call get_order');
select throws_ok($$ select public.order_counts() $$, '42501', null, 'anon cannot call order_counts');
reset role;

select * from finish();
rollback;
