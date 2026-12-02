-- pgTAP: moving a category re-derives its products' listing, path and search document.
begin;

create extension if not exists pgtap with schema extensions;

select plan(9);

-- ---------------------------------------------------------------------------
-- Fixtures (superuser): a listed product in a leaf under an active root, plus two other roots.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('b1000000-0000-0000-0000-000000000001', 'move-vendor@test.local',
    '{"full_name": "Move Vendor", "account_type": "vendor"}');
insert into public.stores (id, owner_id, store_name, slug, status) values
  ('b4000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001',
    'Move Test Store', 'move-test-store', 'active');

insert into public.categories (id, parent_id, slug, name, icon_key, position, is_active) values
  ('b5000000-0000-0000-0000-00000000000a', null, 'move-active-root', 'Moveactive', 'phones', 97, true),
  ('b5000000-0000-0000-0000-00000000000b', null, 'move-hidden-root', 'Movehidden', 'phones', 98, false),
  ('b5000000-0000-0000-0000-00000000000c', null, 'move-other-root', 'Quuxgadgets', 'phones', 99, true);
insert into public.categories (id, parent_id, slug, name, icon_key, position) values
  ('b5000000-0000-0000-0000-0000000000f0', 'b5000000-0000-0000-0000-00000000000a',
    'move-leaf', 'Moveleaf', 'phones', 0);

insert into public.products (id, store_id, category_id, slug, title, status) values
  ('b6000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000001',
    'b5000000-0000-0000-0000-0000000000f0', 'move-test-product', 'Move test product', 'active');
insert into public.product_variants (id, product_id, sku, price_minor, stock_on_hand) values
  ('b7000000-0000-0000-0000-000000000001', 'b6000000-0000-0000-0000-000000000001',
    'MOVE-TEST-1', 100000, 3);

select is(
  (select is_listed from public.products where id = 'b6000000-0000-0000-0000-000000000001'),
  true, 'the product starts listed');

-- ---------------------------------------------------------------------------
-- Moving the leaf under an inactive root hides its products
-- ---------------------------------------------------------------------------
update public.categories set parent_id = 'b5000000-0000-0000-0000-00000000000b'
where id = 'b5000000-0000-0000-0000-0000000000f0';

select is(
  (select category_path from public.products where id = 'b6000000-0000-0000-0000-000000000001'),
  array['b5000000-0000-0000-0000-00000000000b', 'b5000000-0000-0000-0000-0000000000f0']::uuid[],
  'the product''s category path follows the move');

select is(
  (select is_listed from public.products where id = 'b6000000-0000-0000-0000-000000000001'),
  false, 'a move under an inactive parent unlists the product');

set local role anon;

select is(
  (select count(*)::int from public.products where id = 'b6000000-0000-0000-0000-000000000001'),
  0, 'anon cannot read a product moved under an inactive parent');

select is(
  (public.list_products(p_category_slug => 'move-leaf') -> 'items'),
  '[]'::jsonb, 'the listing no longer returns it');

reset role;

-- ---------------------------------------------------------------------------
-- Moving it under an active root lists it again, searchable by the new parent's name
-- ---------------------------------------------------------------------------
update public.categories set parent_id = 'b5000000-0000-0000-0000-00000000000c'
where id = 'b5000000-0000-0000-0000-0000000000f0';

select is(
  (select is_listed from public.products where id = 'b6000000-0000-0000-0000-000000000001'),
  true, 'a move under an active parent lists the product again');

select ok(
  (select search_document @@ to_tsquery('simple', 'quuxgadgets')
   from public.products where id = 'b6000000-0000-0000-0000-000000000001'),
  'the search document has the new parent''s name');

select ok(
  (select not (search_document @@ to_tsquery('simple', 'moveactive'))
   from public.products where id = 'b6000000-0000-0000-0000-000000000001'),
  'the search document dropped the old parent''s name');

set local role anon;

select is(
  (select count(*)::int from public.products where id = 'b6000000-0000-0000-0000-000000000001'),
  1, 'anon can read it again');

reset role;

select * from finish();
rollback;
