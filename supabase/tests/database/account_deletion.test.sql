-- pgTAP: delete_account removes the account and its personal data, keeps detached and redacted
-- order history, refuses vendors, open orders and anon, and the history triggers stay closed.
begin;

create extension if not exists pgtap with schema extensions;

select plan(32);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d6010000-0000-0000-0000-000000000001', 'del-a@test.local', '{"full_name": "Delete A", "account_type": "customer"}'),
  ('d6010000-0000-0000-0000-000000000002', 'del-b@test.local', '{"full_name": "Delete B", "account_type": "customer"}'),
  ('d6010000-0000-0000-0000-000000000003', 'del-c@test.local', '{"full_name": "Delete C", "account_type": "customer"}'),
  ('d6010000-0000-0000-0000-000000000004', 'del-v@test.local', '{"full_name": "Delete V", "account_type": "vendor"}');
insert into public.delivery_zones (id, key, fee_minor, min_days, max_days) values
  ('d6020000-0000-0000-0000-000000000001', 'del_test_zone', 20000, 2, 4);
insert into public.cities (id, name, province, zone_id) values
  ('d6030000-0000-0000-0000-000000000001', 'Deltown', 'Punjab', 'd6020000-0000-0000-0000-000000000001');
insert into public.stores (id, owner_id, store_name, slug, status) values
  ('d6040000-0000-0000-0000-000000000001', 'd6010000-0000-0000-0000-000000000004', 'Delete Store', 'del-store', 'active');
insert into public.categories (id, parent_id, slug, name) values
  ('d6050000-0000-0000-0000-000000000001', null, 'del-test', 'Delete test');
insert into public.products (id, store_id, category_id, slug, title, status) values
  ('d6070000-0000-0000-0000-000000000001', 'd6040000-0000-0000-0000-000000000001',
    'd6050000-0000-0000-0000-000000000001', 'del-phone', 'Delete phone', 'active');
insert into public.product_variants (id, product_id, sku, price_minor, stock_on_hand) values
  ('d6080000-0000-0000-0000-000000000001', 'd6070000-0000-0000-0000-000000000001', 'DEL-1', 100000, 10);

insert into public.addresses (user_id, recipient_name, phone_e164, city_id, area, street)
select u, 'Buyer', '+923001234567', 'd6030000-0000-0000-0000-000000000001', 'Model Town', 'Street 1'
from unnest(array['d6010000-0000-0000-0000-000000000001', 'd6010000-0000-0000-0000-000000000002']::uuid[]) u;
-- Written directly: the listing rules are not under test here.
set local session_replication_role = replica;
insert into public.cart_items (user_id, variant_id, quantity, added_price_minor)
select u, 'd6080000-0000-0000-0000-000000000001', 1, 100000
from unnest(array['d6010000-0000-0000-0000-000000000001', 'd6010000-0000-0000-0000-000000000002']::uuid[]) u;
insert into public.wishlist_items (user_id, product_id, saved_price_minor)
select u, 'd6070000-0000-0000-0000-000000000001', 100000
from unnest(array['d6010000-0000-0000-0000-000000000001', 'd6010000-0000-0000-0000-000000000002']::uuid[]) u;
set local session_replication_role = origin;
insert into auth.sessions (id, user_id) values
  ('d60c0000-0000-0000-0000-000000000001', 'd6010000-0000-0000-0000-000000000001');

-- A: delivered (a1) and cancelled (a2); B: delivered (b1); C: delivered (c1) and shipped (c2).
insert into public.checkouts (
  id, user_id, idempotency_key, address_id, address_snapshot, subtotal_minor, delivery_fee_minor,
  total_minor
)
select c.id, c.user_id, gen_random_uuid(), 'd60b0000-0000-0000-0000-000000000001',
  jsonb_build_object(
    'id', 'd60b0000-0000-0000-0000-000000000001', 'label', 'home', 'recipient_name', 'Buyer',
    'phone_e164', '+923001234567', 'area', 'Model Town', 'street', 'Street 1', 'landmark', 'Near the park',
    'postal_code', '54000', 'country_code', 'PK',
    'city', jsonb_build_object('id', 'd6030000-0000-0000-0000-000000000001', 'name', 'Deltown', 'province', 'Punjab')
  ),
  100000, 20000, 120000
from (values
  ('d60a0000-0000-0000-0000-0000000000a1'::uuid, 'd6010000-0000-0000-0000-000000000001'::uuid),
  ('d60a0000-0000-0000-0000-0000000000a2', 'd6010000-0000-0000-0000-000000000001'),
  ('d60a0000-0000-0000-0000-0000000000b1', 'd6010000-0000-0000-0000-000000000002'),
  ('d60a0000-0000-0000-0000-0000000000c1', 'd6010000-0000-0000-0000-000000000003'),
  ('d60a0000-0000-0000-0000-0000000000c2', 'd6010000-0000-0000-0000-000000000003')
) c(id, user_id);
insert into public.orders (
  id, checkout_id, user_id, store_id, store_name, number, status, subtotal_minor,
  delivery_fee_minor, cod_amount_minor, delivery_min_date, delivery_max_date
)
select ('d6090000' || substr(ch.id::text, 9))::uuid, ch.id, ch.user_id, 'd6040000-0000-0000-0000-000000000001',
  'Delete Store', 'EL-D6' || upper(right(ch.id::text, 2)) || '-0000',
  case right(ch.id::text, 2) when 'a2' then 'cancelled' when 'c2' then 'shipped' else 'delivered' end::public.order_status,
  100000, 20000, 120000, date '2026-11-10', date '2026-11-12'
from public.checkouts ch
where ch.id::text like 'd60a0000-%';
insert into public.order_items (
  order_id, product_id, variant_id, title, warranty_type, warranty_months, unit_price_minor, quantity,
  line_total_minor
)
select o.id, 'd6070000-0000-0000-0000-000000000001', 'd6080000-0000-0000-0000-000000000001', 'Delete phone',
  'none', 0, 100000, 1, 100000
from public.orders o
where o.store_id = 'd6040000-0000-0000-0000-000000000001';
insert into public.order_status_events (order_id, status, actor)
select o.id, 'placed', 'system' from public.orders o where o.store_id = 'd6040000-0000-0000-0000-000000000001';

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true)
$$;

create function pg_temp.personal_rows(p_id uuid) returns jsonb language sql as $$
  select jsonb_build_object(
    'user', (select count(*) from auth.users where id = p_id),
    'profile', (select count(*) from public.profiles where id = p_id),
    'addresses', (select count(*) from public.addresses where user_id = p_id),
    'cart', (select count(*) from public.cart_items where user_id = p_id),
    'wishlist', (select count(*) from public.wishlist_items where user_id = p_id)
  )
$$;

set local role anon;
select throws_ok($$ select public.delete_account() $$, '42501', null, 'anon cannot delete an account');
reset role;

set local role authenticated;
select pg_temp.as_user('d6010000-0000-0000-0000-000000000004');
select throws_ok($$ select public.delete_account() $$, '42501', null, 'a vendor is refused');

select pg_temp.as_user('d6010000-0000-0000-0000-000000000003');
select throws_ok($$ select public.delete_account() $$, 'EL013', null, 'a buyer with an open order is refused');

select pg_temp.as_user('d6010000-0000-0000-0000-000000000001');
select throws_ok($$ update public.orders set user_id = null $$, '42501', null, 'a buyer cannot detach orders directly');
select lives_ok($$ select public.delete_account() $$, 'a buyer with past orders deletes their account');
select throws_ok($$ select public.delete_account() $$, '42501', null,
  'a session left over from the deleted account is refused');
select is((select count(*) from public.orders), 0::bigint, 'that session reads no order');
reset role;

select is(pg_temp.personal_rows('d6010000-0000-0000-0000-000000000004') ->> 'user', '1', 'the vendor still exists');
select results_eq(
  $$ select o.user_id, o.status from public.orders o where o.id = 'd6090000-0000-0000-0000-0000000000c2' $$,
  $$ values ('d6010000-0000-0000-0000-000000000003'::uuid, 'shipped'::public.order_status) $$,
  'the refused buyer keeps their open order');
select is(pg_temp.personal_rows('d6010000-0000-0000-0000-000000000003') ->> 'profile', '1',
  'the refused buyer keeps their account');
select is(
  (select ch.address_snapshot ->> 'recipient_name' from public.checkouts ch
   where ch.id = 'd60a0000-0000-0000-0000-0000000000c1'),
  'Buyer', 'nothing of the refused buyer is redacted');

select is(pg_temp.personal_rows('d6010000-0000-0000-0000-000000000001'),
  '{"user": 0, "profile": 0, "addresses": 0, "cart": 0, "wishlist": 0}'::jsonb,
  'the login, profile, addresses, cart and wishlist are gone');
select is((select count(*) from auth.sessions where user_id = 'd6010000-0000-0000-0000-000000000001'), 0::bigint,
  'no session of the deleted account remains');
select results_eq(
  $$ select o.id, o.user_id, o.status, o.cod_amount_minor from public.orders o
     where o.checkout_id in ('d60a0000-0000-0000-0000-0000000000a1', 'd60a0000-0000-0000-0000-0000000000a2')
     order by o.id $$,
  $$ values
    ('d6090000-0000-0000-0000-0000000000a1'::uuid, null::uuid, 'delivered'::public.order_status, 120000::bigint),
    ('d6090000-0000-0000-0000-0000000000a2', null, 'cancelled', 120000) $$,
  'past orders remain, detached, with their status and amounts');
select is(
  (select count(*) from public.order_items i
   where i.order_id in ('d6090000-0000-0000-0000-0000000000a1', 'd6090000-0000-0000-0000-0000000000a2')),
  2::bigint, 'their items remain');
select is(
  (select count(*) from public.order_status_events e
   where e.order_id in ('d6090000-0000-0000-0000-0000000000a1', 'd6090000-0000-0000-0000-0000000000a2')),
  2::bigint, 'their status events remain');
select results_eq(
  $$ select ch.user_id, ch.address_snapshot, ch.total_minor from public.checkouts ch
     where ch.id in ('d60a0000-0000-0000-0000-0000000000a1', 'd60a0000-0000-0000-0000-0000000000a2') $$,
  $$ select null::uuid, jsonb_build_object(
       'id', 'd60b0000-0000-0000-0000-000000000001', 'country_code', 'PK',
       'city', jsonb_build_object('id', 'd6030000-0000-0000-0000-000000000001', 'name', 'Deltown', 'province', 'Punjab')
     ), 120000::bigint
     from generate_series(1, 2) $$,
  'checkouts are detached and keep only the city, province and country of the address');
select is(pg_catalog.current_setting('electra.deleting_account', true), '',
  'the detach setting does not outlive the deletion');

select is(pg_temp.personal_rows('d6010000-0000-0000-0000-000000000002'),
  '{"user": 1, "profile": 1, "addresses": 1, "cart": 1, "wishlist": 1}'::jsonb,
  'another buyer''s account and personal data are untouched');
select results_eq(
  $$ select o.user_id, ch.user_id, ch.address_snapshot ->> 'street' from public.orders o
     join public.checkouts ch on ch.id = o.checkout_id
     where o.id = 'd6090000-0000-0000-0000-0000000000b1' $$,
  $$ values ('d6010000-0000-0000-0000-000000000002'::uuid, 'd6010000-0000-0000-0000-000000000002'::uuid, 'Street 1') $$,
  'another buyer''s orders and snapshots are untouched');
set local role authenticated;
select pg_temp.as_user('d6010000-0000-0000-0000-000000000002');
select is(jsonb_array_length(public.list_orders() -> 'items'), 1, 'another buyer still sees only their own order');
reset role;

select throws_ok($$ update public.orders set user_id = null where id = 'd6090000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'the table owner cannot detach an order outside delete_account');
select throws_ok($$ update public.checkouts set user_id = null where id = 'd60a0000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'the table owner cannot detach a checkout outside delete_account');
select set_config('electra.deleting_account', 'd6010000-0000-0000-0000-000000000003', true);
select throws_ok($$ update public.checkouts set user_id = null where id = 'd60a0000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'the setting detaches only the buyer it names');
select set_config('electra.deleting_account', 'd6010000-0000-0000-0000-000000000002', true);
select throws_ok(
  $$ update public.checkouts set user_id = null, created_at = now() - interval '1 day'
     where id = 'd60a0000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'detaching a checkout cannot change anything else');
select throws_ok(
  $$ update public.orders set user_id = null, store_name = 'Renamed' where id = 'd6090000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'detaching an order cannot change anything else');
select throws_ok($$ delete from public.checkouts where id = 'd60a0000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'the setting does not allow deleting a checkout');
select throws_ok($$ delete from public.orders where id = 'd6090000-0000-0000-0000-0000000000b1' $$,
  '42501', null, 'the setting does not allow deleting an order');
select set_config('electra.deleting_account', '', true);

select throws_ok(
  $$ update public.orders set user_id = 'd6010000-0000-0000-0000-000000000002'
     where id = 'd6090000-0000-0000-0000-0000000000a1' $$,
  '42501', null, 'a detached order cannot be given to anyone');
select throws_ok(
  $$ update public.checkouts set address_snapshot = '{}' where id = 'd60a0000-0000-0000-0000-0000000000a1' $$,
  '42501', null, 'a detached checkout stays immutable');
select throws_ok($$ update public.order_items set quantity = 2 where order_id = 'd6090000-0000-0000-0000-0000000000a1' $$,
  '42501', null, 'order items stay immutable');
select throws_ok($$ truncate public.checkouts cascade $$, '42501', null, 'history still cannot be truncated');

select * from finish();
rollback;
