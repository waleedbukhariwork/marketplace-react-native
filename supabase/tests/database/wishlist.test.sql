-- pgTAP: wishlist policies, server-set columns, limits and list_wishlist.
begin;

create extension if not exists pgtap with schema extensions;

select plan(23);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d1010000-0000-0000-0000-000000000001', 'wish-a@test.local', '{"full_name": "Wish A", "account_type": "customer"}'),
  ('d1010000-0000-0000-0000-000000000002', 'wish-b@test.local', '{"full_name": "Wish B", "account_type": "customer"}'),
  ('d1010000-0000-0000-0000-000000000003', 'wish-v@test.local', '{"full_name": "Wish V", "account_type": "vendor"}');
insert into public.stores (id, owner_id, store_name, slug, status) values
  ('d1040000-0000-0000-0000-000000000001', 'd1010000-0000-0000-0000-000000000003', 'Wish Store', 'wish-store', 'active');
insert into public.categories (id, parent_id, slug, name) values
  ('d1050000-0000-0000-0000-000000000001', null, 'wish-test', 'Wish test');

insert into public.products (id, store_id, category_id, slug, title, status) values
  ('d1070000-0000-0000-0000-000000000001', 'd1040000-0000-0000-0000-000000000001',
    'd1050000-0000-0000-0000-000000000001', 'wish-listed', 'Wish listed', 'active'),
  ('d1070000-0000-0000-0000-000000000002', 'd1040000-0000-0000-0000-000000000001',
    'd1050000-0000-0000-0000-000000000001', 'wish-draft', 'Wish draft', 'draft');
insert into public.products (id, store_id, category_id, slug, title, status)
select ('d1070000-0000-0000-0001-' || lpad(g::text, 12, '0'))::uuid, 'd1040000-0000-0000-0000-000000000001',
  'd1050000-0000-0000-0000-000000000001', 'wish-fill-' || g, 'Wish fill ' || g, 'active'
from generate_series(1, 200) g;
insert into public.product_variants (product_id, sku, price_minor, stock_on_hand)
select id, 'WISH', 50000, 1 from public.products where slug like 'wish-%';

create function pg_temp.affected(p_sql text) returns integer language plpgsql as $$
declare n integer; begin execute p_sql; get diagnostics n = row_count; return n; end $$;

create function pg_temp.all_pages(p_limit integer) returns integer[] language plpgsql as $$
declare v_page jsonb; v_cursor text; v_ids text[] := '{}'; v_pages integer := 0;
begin
  loop
    v_page := public.list_wishlist(v_cursor, p_limit);
    v_pages := v_pages + 1;
    v_ids := v_ids || array(select i ->> 'product_id' from jsonb_array_elements(v_page -> 'items') i);
    v_cursor := v_page ->> 'next_cursor';
    exit when v_cursor is null;
  end loop;
  return array[v_pages, cardinality(v_ids), (select count(distinct x)::integer from unnest(v_ids) x)];
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d1010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select lives_ok(
  $$ insert into public.wishlist_items (product_id) values ('d1070000-0000-0000-0000-000000000001') $$,
  'a customer saves a listed product');
select results_eq(
  $$ select user_id, saved_price_minor from public.wishlist_items $$,
  $$ values ('d1010000-0000-0000-0000-000000000001'::uuid, 50000::bigint) $$,
  'the owner and saved price are set by the server');
select lives_ok(
  $$ insert into public.wishlist_items (product_id) values ('d1070000-0000-0000-0000-000000000001') $$,
  'saving it again is not an error');
select is((select count(*)::integer from public.wishlist_items), 1, '... and adds nothing');
select throws_ok(
  $$ insert into public.wishlist_items (user_id, product_id)
     values ('d1010000-0000-0000-0000-000000000002', 'd1070000-0000-0000-0000-000000000001') $$,
  '42501', null, 'a customer cannot save for someone else');
select throws_ok(
  $$ insert into public.wishlist_items (product_id, saved_price_minor) values ('d1070000-0000-0000-0000-000000000001', 1) $$,
  '42501', null, 'a customer cannot choose the saved price');
select throws_ok(
  $$ update public.wishlist_items set saved_price_minor = 1 $$, '42501', null, 'saved rows cannot be edited');
select throws_ok(
  $$ insert into public.wishlist_items (product_id) values ('d1070000-0000-0000-0000-000000000002') $$,
  'EL008', null, 'an unlisted product cannot be saved');

select is(public.list_wishlist() #>> '{items,0,product,slug}', 'wish-listed', 'list_wishlist returns the card');
select throws_ok($$ select public.list_wishlist('garbage!') $$, 'EL100', null, 'a malformed cursor is EL100');

reset role;
update public.products set status = 'draft' where id = 'd1070000-0000-0000-0000-000000000001';
set local role authenticated;
select is(public.list_wishlist() #> '{items,0,product}', 'null'::jsonb,
  'an item that is no longer listed stays, with no card');
reset role;
update public.products set status = 'active' where id = 'd1070000-0000-0000-0000-000000000001';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d1010000-0000-0000-0000-000000000002", "role": "authenticated"}', true);

select is((select count(*)::integer from public.wishlist_items), 0, 'another buyer cannot read the items');
select is(public.list_wishlist() -> 'items', '[]'::jsonb, '... nor list them');
select is(pg_temp.affected($$ delete from public.wishlist_items $$), 0, '... nor delete them');

reset role;
insert into public.products (id, store_id, category_id, slug, title, option_names, status) values
  ('d1070000-0000-0000-0000-000000000003', 'd1040000-0000-0000-0000-000000000001',
    'd1050000-0000-0000-0000-000000000001', 'wish-options', 'Wish options', '{Colour}', 'active');
insert into public.product_variants (product_id, sku, option_values, price_minor, stock_on_hand) values
  ('d1070000-0000-0000-0000-000000000003', 'WISH-B', '{Black}', 50000, 1),
  ('d1070000-0000-0000-0000-000000000003', 'WISH-W', '{White}', 50000, 1);
insert into public.wishlist_items (user_id, product_id) values
  ('d1010000-0000-0000-0000-000000000002', 'd1070000-0000-0000-0000-000000000001'),
  ('d1010000-0000-0000-0000-000000000002', 'd1070000-0000-0000-0000-000000000003');
set local role authenticated;
select is(
  (select pg_catalog.jsonb_object_agg(i ->> 'product_id', i -> 'single_variant_id')
   from pg_catalog.jsonb_array_elements(public.list_wishlist() -> 'items') i),
  pg_catalog.jsonb_build_object(
    'd1070000-0000-0000-0000-000000000001',
    (select v.id from public.product_variants v where v.product_id = 'd1070000-0000-0000-0000-000000000001'),
    'd1070000-0000-0000-0000-000000000003', null),
  'the list offers a one-tap add only for a product with a single variant');

select set_config('request.jwt.claims', '{"sub": "d1010000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into public.wishlist_items (product_id) values ('d1070000-0000-0000-0000-000000000001') $$,
  '42501', null, 'a vendor cannot save products');
reset role;

set local role anon;
select throws_ok($$ select product_id from public.wishlist_items $$, '42501', null, 'anon cannot read wishlists');
select throws_ok($$ select public.list_wishlist() $$, '42501', null, 'anon cannot call list_wishlist');
reset role;

insert into public.wishlist_items (user_id, product_id)
select 'd1010000-0000-0000-0000-000000000001', id from public.products where slug like 'wish-fill-%' and slug <> 'wish-fill-200';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d1010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select throws_ok(
  $$ insert into public.wishlist_items (product_id) values ('d1070000-0000-0000-0001-000000000200') $$,
  'EL007', null, 'the 201st item is refused');
select lives_ok(
  $$ insert into public.wishlist_items (product_id) values ('d1070000-0000-0000-0000-000000000001') $$,
  'a repeat save at the limit is still harmless');
select is(pg_temp.all_pages(50), array[4, 200, 200], '200 items page in 4 pages of 50 with no duplicates');
select is(pg_temp.affected($$ delete from public.wishlist_items where product_id = 'd1070000-0000-0000-0000-000000000001' $$),
  1, 'the owner removes an item');
select lives_ok(
  $$ insert into public.wishlist_items (product_id) values ('d1070000-0000-0000-0001-000000000200') $$,
  'with room again, a new item can be saved');
reset role;

select * from finish();
rollback;
