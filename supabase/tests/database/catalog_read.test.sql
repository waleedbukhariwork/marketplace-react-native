-- pgTAP: catalog and delivery reference reads (allowed and denied), no client writes, and the
-- derived columns that decide visibility (offer, listing, category chain).
begin;

create extension if not exists pgtap with schema extensions;

select plan(58);

-- ---------------------------------------------------------------------------
-- Fixtures (superuser)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('c0010000-0000-0000-0000-000000000001', 'read-vendor@test.local',
    '{"full_name": "Read Vendor", "account_type": "vendor"}'),
  ('c0010000-0000-0000-0000-000000000002', 'read-pending@test.local',
    '{"full_name": "Read Pending", "account_type": "vendor"}'),
  ('c0010000-0000-0000-0000-000000000003', 'read-buyer@test.local',
    '{"full_name": "Read Buyer", "account_type": "customer"}');

insert into public.delivery_zones (id, key, fee_minor, free_over_minor, min_days, max_days, is_active) values
  ('c0020000-0000-0000-0000-000000000001', 'read_test_zone', 10000, null, 2, 4, true),
  ('c0020000-0000-0000-0000-000000000002', 'read_test_off', 10000, null, 2, 4, false);
insert into public.cities (id, name, province, zone_id, is_active) values
  ('c0030000-0000-0000-0000-000000000001', 'Readtown', 'Punjab', 'c0020000-0000-0000-0000-000000000001', true),
  ('c0030000-0000-0000-0000-000000000002', 'Readclosed', 'Punjab', 'c0020000-0000-0000-0000-000000000001', false),
  ('c0030000-0000-0000-0000-000000000003', 'Readoffzone', 'Punjab', 'c0020000-0000-0000-0000-000000000002', true);

insert into public.stores (id, owner_id, store_name, slug, status) values
  ('c0040000-0000-0000-0000-000000000001', 'c0010000-0000-0000-0000-000000000001',
    'Read Store', 'read-store', 'active'),
  ('c0040000-0000-0000-0000-000000000002', 'c0010000-0000-0000-0000-000000000002',
    'Read Pending Store', 'read-pending-store', 'pending');

insert into public.categories (id, parent_id, slug, name, is_active) values
  ('c0050000-0000-0000-0000-000000000001', null, 'read-root', 'Read root', true),
  ('c0050000-0000-0000-0000-000000000003', null, 'read-hidden-root', 'Read hidden root', false);
insert into public.categories (id, parent_id, slug, name, is_active) values
  ('c0050000-0000-0000-0000-000000000002', 'c0050000-0000-0000-0000-000000000001', 'read-leaf', 'Read leaf', true),
  ('c0050000-0000-0000-0000-000000000004', 'c0050000-0000-0000-0000-000000000003', 'read-orphan', 'Read orphan', true);

insert into public.brands (id, slug, name, is_active) values
  ('c0060000-0000-0000-0000-000000000001', 'read-brand', 'Read Brand', true),
  ('c0060000-0000-0000-0000-000000000002', 'read-hidden-brand', 'Read Hidden Brand', false);

insert into public.spec_attributes (id, key, label, data_type, is_active) values
  ('c00a0000-0000-0000-0000-000000000001', 'read_active', 'Read active', 'text', true),
  ('c00a0000-0000-0000-0000-000000000002', 'read_hidden', 'Read hidden', 'text', false);
insert into public.category_spec_attributes (category_id, attribute_id) values
  ('c0050000-0000-0000-0000-000000000002', 'c00a0000-0000-0000-0000-000000000001'),
  ('c0050000-0000-0000-0000-000000000004', 'c00a0000-0000-0000-0000-000000000001');

-- P1 listed; P2 draft; P3 pending store; P4 under an inactive root; P5 inactive brand; P6 no variants.
insert into public.products (id, store_id, category_id, brand_id, slug, title, option_names, status) values
  ('c0070000-0000-0000-0000-000000000001', 'c0040000-0000-0000-0000-000000000001',
    'c0050000-0000-0000-0000-000000000002', 'c0060000-0000-0000-0000-000000000001',
    'read-listed', 'Read listed', '{Colour}', 'active'),
  ('c0070000-0000-0000-0000-000000000002', 'c0040000-0000-0000-0000-000000000001',
    'c0050000-0000-0000-0000-000000000002', null, 'read-draft', 'Read draft', '{}', 'draft'),
  ('c0070000-0000-0000-0000-000000000003', 'c0040000-0000-0000-0000-000000000002',
    'c0050000-0000-0000-0000-000000000002', null, 'read-pending', 'Read pending', '{}', 'active'),
  ('c0070000-0000-0000-0000-000000000004', 'c0040000-0000-0000-0000-000000000001',
    'c0050000-0000-0000-0000-000000000004', null, 'read-orphan-product', 'Read orphan', '{}', 'active'),
  ('c0070000-0000-0000-0000-000000000005', 'c0040000-0000-0000-0000-000000000001',
    'c0050000-0000-0000-0000-000000000002', 'c0060000-0000-0000-0000-000000000002',
    'read-hidden-brand-product', 'Read hidden brand', '{}', 'active'),
  ('c0070000-0000-0000-0000-000000000006', 'c0040000-0000-0000-0000-000000000001',
    'c0050000-0000-0000-0000-000000000002', null, 'read-no-variants', 'Read no variants', '{}', 'active');

insert into public.product_variants (id, product_id, sku, option_values, price_minor, stock_on_hand, is_active) values
  ('c0080000-0000-0000-0000-000000000001', 'c0070000-0000-0000-0000-000000000001', 'READ-1', '{Black}', 200000, 3, true),
  ('c0080000-0000-0000-0000-000000000002', 'c0070000-0000-0000-0000-000000000001', 'READ-2', '{White}', 100000, 3, false),
  ('c0080000-0000-0000-0000-000000000003', 'c0070000-0000-0000-0000-000000000002', 'READ-3', '{}', 100000, 3, true),
  ('c0080000-0000-0000-0000-000000000004', 'c0070000-0000-0000-0000-000000000003', 'READ-4', '{}', 100000, 3, true),
  ('c0080000-0000-0000-0000-000000000005', 'c0070000-0000-0000-0000-000000000004', 'READ-5', '{}', 100000, 3, true),
  ('c0080000-0000-0000-0000-000000000006', 'c0070000-0000-0000-0000-000000000005', 'READ-6', '{}', 100000, 3, true);

insert into public.product_images (id, product_id, variant_id, storage_key, position, width, height, alt_text) values
  ('c0090000-0000-0000-0000-000000000001', 'c0070000-0000-0000-0000-000000000001', null, 'test/read-0', 0, 10, 10, 'Front'),
  ('c0090000-0000-0000-0000-000000000002', 'c0070000-0000-0000-0000-000000000001',
    'c0080000-0000-0000-0000-000000000002', 'test/read-1', 1, 10, 10, 'White'),
  ('c0090000-0000-0000-0000-000000000003', 'c0070000-0000-0000-0000-000000000001',
    'c0080000-0000-0000-0000-000000000001', 'test/read-2', 2, 10, 10, 'Black'),
  ('c0090000-0000-0000-0000-000000000004', 'c0070000-0000-0000-0000-000000000002', null, 'test/read-3', 0, 10, 10, 'Draft');

insert into public.product_specs (product_id, attribute_id, value_text) values
  ('c0070000-0000-0000-0000-000000000001', 'c00a0000-0000-0000-0000-000000000001', 'Readvalue'),
  ('c0070000-0000-0000-0000-000000000002', 'c00a0000-0000-0000-0000-000000000001', 'Readvalue');

-- ---------------------------------------------------------------------------
-- Derived columns (superuser writes, as trusted code will)
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select price_minor, in_stock, is_listed from public.products
     where id = 'c0070000-0000-0000-0000-000000000001' $$,
  $$ values (200000::bigint, true, true) $$,
  'the offer is the active variant, not the cheaper inactive one');

update public.products set price_minor = 1, in_stock = false, compare_at_minor = null
where id = 'c0070000-0000-0000-0000-000000000001';
select results_eq(
  $$ select price_minor, in_stock from public.products where id = 'c0070000-0000-0000-0000-000000000001' $$,
  $$ values (200000::bigint, true) $$,
  'a direct write of the offer is re-derived from the variants');

update public.products set price_minor = 5000 where id = 'c0070000-0000-0000-0000-000000000006';
select results_eq(
  $$ select price_minor, is_listed from public.products where id = 'c0070000-0000-0000-0000-000000000006' $$,
  $$ values (null::bigint, false) $$,
  'a product without variants cannot be listed by writing a price');

update public.product_variants set is_active = false where id = 'c0080000-0000-0000-0000-000000000001';
select results_eq(
  $$ select price_minor, is_listed from public.products where id = 'c0070000-0000-0000-0000-000000000001' $$,
  $$ values (null::bigint, false) $$,
  'deactivating the last active variant unlists the product');
update public.product_variants set is_active = true where id = 'c0080000-0000-0000-0000-000000000001';
select is(
  (select is_listed from public.products where id = 'c0070000-0000-0000-0000-000000000001'),
  true, 'reactivating it lists the product again');

select throws_ok(
  $$ update public.products set option_names = '{Colour,Size}' where id = 'c0070000-0000-0000-0000-000000000001' $$,
  '23514', null, 'option names cannot change away from the variants'' values');
select lives_ok(
  $$ update public.products set option_names = '{Finish}' where id = 'c0070000-0000-0000-0000-000000000001' $$,
  'renaming an option keeps the variants valid');

update public.categories set path = '{}', depth = 2, chain_active = false
where id = 'c0050000-0000-0000-0000-000000000002';
select results_eq(
  $$ select path, depth, chain_active from public.categories where id = 'c0050000-0000-0000-0000-000000000002' $$,
  $$ values (array['c0050000-0000-0000-0000-000000000001', 'c0050000-0000-0000-0000-000000000002']::uuid[],
       1::smallint, true) $$,
  'a category''s path, depth and chain cannot be written directly');

select is(
  (select chain_active from public.categories where id = 'c0050000-0000-0000-0000-000000000004'),
  false, 'an active category under an inactive root is not chain-active');

update public.categories set is_active = true where id = 'c0050000-0000-0000-0000-000000000003';
select results_eq(
  $$ select (select chain_active from public.categories where id = 'c0050000-0000-0000-0000-000000000004'),
       (select is_listed from public.products where id = 'c0070000-0000-0000-0000-000000000004') $$,
  $$ values (true, true) $$,
  'activating the root makes its child visible and lists its products');
update public.categories set is_active = false where id = 'c0050000-0000-0000-0000-000000000003';
select results_eq(
  $$ select (select chain_active from public.categories where id = 'c0050000-0000-0000-0000-000000000004'),
       (select is_listed from public.products where id = 'c0070000-0000-0000-0000-000000000004') $$,
  $$ values (false, false) $$,
  'deactivating it again hides both');

-- Three levels: the root's change reaches a grandchild's products through the child.
insert into public.categories (id, parent_id, slug, name) values
  ('c0050000-0000-0000-0000-000000000005', 'c0050000-0000-0000-0000-000000000002', 'chain-grandchild', 'Chain grandchild');
insert into public.products (id, store_id, category_id, slug, title, status) values
  ('c0070000-0000-0000-0000-000000000007', 'c0040000-0000-0000-0000-000000000001',
    'c0050000-0000-0000-0000-000000000005', 'chain-grandchild-product', 'Chain grandchild product', 'active');
insert into public.product_variants (product_id, sku, price_minor, stock_on_hand) values
  ('c0070000-0000-0000-0000-000000000007', 'CHAIN-1', 100000, 1);
update public.categories set is_active = false where id = 'c0050000-0000-0000-0000-000000000001';
select results_eq(
  $$ select (select chain_active from public.categories where id = 'c0050000-0000-0000-0000-000000000005'),
       (select is_listed from public.products where id = 'c0070000-0000-0000-0000-000000000007') $$,
  $$ values (false, false) $$,
  'deactivating a root hides its grandchild category and unlists its products');
update public.categories set is_active = true where id = 'c0050000-0000-0000-0000-000000000001';
select results_eq(
  $$ select (select chain_active from public.categories where id = 'c0050000-0000-0000-0000-000000000005'),
       (select is_listed from public.products where id = 'c0070000-0000-0000-0000-000000000007') $$,
  $$ values (true, true) $$,
  'reactivating it lists them again');

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'product-images' $$,
  $$ values (true, 5242880::bigint, array['image/webp', 'image/jpeg', 'image/png']) $$,
  'the product image bucket has the declared settings');

-- ---------------------------------------------------------------------------
-- Anonymous reads
-- ---------------------------------------------------------------------------
set local role anon;

select results_eq(
  $$ select slug from public.stores where slug in ('read-store', 'read-pending-store') $$,
  $$ values ('read-store') $$, 'anon reads active stores only');
select throws_ok($$ select owner_id from public.stores $$, '42501', null, 'anon cannot read store owners');

select results_eq(
  $$ select slug from public.categories where slug like 'read-%' order by slug $$,
  $$ values ('read-leaf'), ('read-root') $$,
  'anon reads categories whose whole chain is active (not an inactive root or its child)');

select results_eq(
  $$ select slug from public.brands where slug like 'read-%' $$,
  $$ values ('read-brand') $$, 'anon reads active brands only');

select results_eq(
  $$ select slug from public.products where slug like 'read-%' $$,
  $$ values ('read-listed') $$,
  'anon reads listed products only (not draft, pending store, hidden chain, hidden brand, unpriced)');

select results_eq(
  $$ select sku from public.product_variants where sku like 'READ-%' $$,
  $$ values ('READ-1') $$, 'anon reads active variants of listed products only');
select throws_ok(
  $$ select stock_on_hand from public.product_variants $$, '42501', null, 'anon cannot read stock_on_hand');

select results_eq(
  $$ select storage_key from public.product_images where storage_key like 'test/read-%' order by position $$,
  $$ values ('test/read-0'), ('test/read-2') $$,
  'anon reads images of listed products, except those of an inactive variant');

select results_eq(
  $$ select key from public.spec_attributes where key like 'read_%' $$,
  $$ values ('read_active') $$, 'anon reads active spec attributes only');

select results_eq(
  $$ select category_id from public.category_spec_attributes
     where attribute_id = 'c00a0000-0000-0000-0000-000000000001' $$,
  $$ values ('c0050000-0000-0000-0000-000000000002'::uuid) $$,
  'anon reads templates of visible categories only');

select results_eq(
  $$ select product_id from public.product_specs where attribute_id = 'c00a0000-0000-0000-0000-000000000001' $$,
  $$ values ('c0070000-0000-0000-0000-000000000001'::uuid) $$,
  'anon reads specs of listed products only');

select results_eq(
  $$ select key from public.delivery_zones where key like 'read_test%' $$,
  $$ values ('read_test_zone') $$, 'anon reads active zones only');
select results_eq(
  $$ select name from public.cities where name like 'Read%' $$,
  $$ values ('Readtown') $$, 'anon reads active cities in active zones only');

-- ---------------------------------------------------------------------------
-- No client role writes the catalog
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.categories (slug, name) values ('read-x', 'X') $$,
  '42501', null, 'anon cannot insert categories');
select throws_ok($$ update public.products set title = 'X' $$, '42501', null, 'anon cannot update products');
select throws_ok($$ delete from public.brands $$, '42501', null, 'anon cannot delete brands');
select throws_ok($$ insert into public.delivery_zones (key, fee_minor, min_days, max_days) values ('x_zone', 1, 1, 1) $$,
  '42501', null, 'anon cannot insert delivery zones');

reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "c0010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select results_eq(
  $$ select slug from public.products where slug like 'read-%' $$,
  $$ values ('read-listed') $$, 'the store owner reads only listed products too');
select throws_ok(
  $$ select stock_on_hand from public.product_variants $$, '42501', null,
  'the store owner cannot read stock_on_hand through the API');
select throws_ok(
  $$ insert into public.products (store_id, category_id, slug, title)
     values ('c0040000-0000-0000-0000-000000000001', 'c0050000-0000-0000-0000-000000000002', 'read-new', 'Read new') $$,
  '42501', null, 'a vendor cannot insert products');
select throws_ok($$ update public.products set price_minor = 1 $$, '42501', null, 'a vendor cannot write prices');
select throws_ok($$ update public.product_variants set stock_on_hand = 99 $$, '42501', null,
  'a vendor cannot write stock');
select throws_ok(
  $$ insert into public.product_variants (product_id, sku, price_minor)
     values ('c0070000-0000-0000-0000-000000000001', 'READ-X', 1) $$,
  '42501', null, 'a vendor cannot insert variants');
select throws_ok(
  $$ insert into public.product_images (product_id, storage_key, position, width, height, alt_text)
     values ('c0070000-0000-0000-0000-000000000001', 'test/x', 5, 1, 1, 'X') $$,
  '42501', null, 'a vendor cannot insert images');
select throws_ok(
  $$ insert into public.product_specs (product_id, attribute_id, value_text)
     values ('c0070000-0000-0000-0000-000000000001', 'c00a0000-0000-0000-0000-000000000001', 'X') $$,
  '42501', null, 'a vendor cannot insert specs');
select throws_ok($$ update public.spec_attributes set is_filterable = true $$, '42501', null,
  'a vendor cannot change spec attributes');
select throws_ok($$ delete from public.category_spec_attributes $$, '42501', null,
  'a vendor cannot change category templates');
select throws_ok($$ update public.categories set is_active = false $$, '42501', null,
  'a vendor cannot change categories');
select throws_ok($$ update public.cities set cod_available = false $$, '42501', null,
  'a vendor cannot change cities');
select throws_ok($$ update public.stores set status = 'active' $$, '42501', null,
  'a vendor cannot change a store''s status');
select throws_ok($$ update public.stores set city_id = null $$, '42501', null,
  'a vendor cannot change a store''s city');

reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "c0010000-0000-0000-0000-000000000003", "role": "authenticated"}', true);

select results_eq(
  $$ select slug from public.categories where slug like 'read-%' order by slug $$,
  $$ values ('read-leaf'), ('read-root') $$, 'a customer sees the same categories');
select results_eq(
  $$ select sku from public.product_variants where sku like 'READ-%' $$,
  $$ values ('READ-1') $$, 'a customer sees the same variants');
select results_eq(
  $$ select storage_key from public.product_images where storage_key like 'test/read-%' order by position $$,
  $$ values ('test/read-0'), ('test/read-2') $$, 'a customer sees the same images');
select results_eq(
  $$ select name from public.cities where name like 'Read%' $$,
  $$ values ('Readtown') $$, 'a customer sees the same cities');
select throws_ok($$ delete from public.products $$, '42501', null, 'a customer cannot delete products');
select throws_ok($$ insert into public.brands (slug, name) values ('read-new', 'New') $$, '42501', null,
  'a customer cannot insert brands');
select throws_ok($$ update public.delivery_zones set fee_minor = 0 $$, '42501', null,
  'a customer cannot change delivery fees');
select throws_ok($$ select is_active from public.categories $$, '42501', null,
  'clients cannot read unpublished category columns');
select throws_ok($$ select chain_active from public.categories $$, '42501', null,
  'clients cannot read the derived chain column');

reset role;

-- ---------------------------------------------------------------------------
-- Product columns are granted one by one, so a new column starts private
-- ---------------------------------------------------------------------------
select ok(not has_table_privilege('anon', 'public.products', 'select'),
  'anon has no table-wide select on products');
select is_empty(
  $$ select a.attname from pg_catalog.pg_attribute a
     where a.attrelid = 'public.products'::regclass and a.attnum > 0 and not a.attisdropped
       and not (has_column_privilege('anon', a.attrelid, a.attnum, 'select')
         and has_column_privilege('authenticated', a.attrelid, a.attnum, 'select')) $$,
  'every current products column is granted to both client roles');
alter table public.products add column zz_private integer;
select ok(not has_column_privilege('anon', 'public.products', 'zz_private', 'select'),
  'a column added later is not readable by anon');
set local role anon;
select throws_ok($$ select public.get_product('read-listed') $$, '42501', null,
  '... and whole-row reads fail rather than return it');
reset role;

select * from finish();
rollback;
