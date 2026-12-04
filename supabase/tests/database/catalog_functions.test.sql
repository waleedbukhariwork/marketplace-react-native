-- pgTAP: list_products (filters, sorts, paging, refusals), catalog_home, catalog_facets,
-- get_product, product_cards and delivery_estimate, as anon.
begin;

create extension if not exists pgtap with schema extensions;

select plan(95);

insert into auth.users (id, email, raw_user_meta_data) values
  ('c2010000-0000-0000-0000-000000000001', 'fn-vendor@test.local',
    '{"full_name": "Fn Vendor", "account_type": "vendor"}');

insert into public.delivery_zones (id, key, fee_minor, free_over_minor, min_days, max_days, is_active) values
  ('c2020000-0000-0000-0000-000000000001', 'fn_test_zone', 15000, 500000, 2, 9, true),
  ('c2020000-0000-0000-0000-000000000002', 'fn_test_off', 15000, null, 2, 4, false);
insert into public.cities (id, name, province, zone_id, cod_available, is_active) values
  ('c2030000-0000-0000-0000-000000000001', 'Fntown', 'Sindh', 'c2020000-0000-0000-0000-000000000001', true, true),
  ('c2030000-0000-0000-0000-000000000002', 'Fnclosed', 'Sindh', 'c2020000-0000-0000-0000-000000000001', true, false),
  ('c2030000-0000-0000-0000-000000000003', 'Fnoffzone', 'Sindh', 'c2020000-0000-0000-0000-000000000002', true, true);

insert into public.stores (id, owner_id, store_name, slug, status, city_id) values
  ('c2040000-0000-0000-0000-000000000001', 'c2010000-0000-0000-0000-000000000001',
    'Fn Store', 'fn-store', 'active', 'c2030000-0000-0000-0000-000000000001');

insert into public.categories (id, parent_id, slug, name) values
  ('c2050000-0000-0000-0000-000000000001', null, 'fn-root', 'Fn root'),
  ('c2050000-0000-0000-0000-000000000003', null, 'fn-many', 'Fn many');
insert into public.categories (id, parent_id, slug, name) values
  ('c2050000-0000-0000-0000-000000000002', 'c2050000-0000-0000-0000-000000000001', 'fn-leaf', 'Fn leaf');

insert into public.brands (id, slug, name) values
  ('c2060000-0000-0000-0000-000000000001', 'fn-brand-a', 'Fn Brand A'),
  ('c2060000-0000-0000-0000-000000000002', 'fn-brand-b', 'Fn Brand B');

insert into public.spec_attributes (id, key, label, data_type, unit, is_filterable) values
  ('c20a0000-0000-0000-0000-000000000001', 'fn_ram', 'Fn RAM', 'number', 'GB', true);
insert into public.category_spec_attributes (category_id, attribute_id) values
  ('c2050000-0000-0000-0000-000000000002', 'c20a0000-0000-0000-0000-000000000001');

insert into public.products (
  id, store_id, category_id, brand_id, slug, title, option_names, condition, condition_grade,
  warranty_type, warranty_months, pta_status, status, published_at, rating_avg, sold_count
) values
  ('c2070000-0000-0000-0000-000000000001', 'c2040000-0000-0000-0000-000000000001',
    'c2050000-0000-0000-0000-000000000002', 'c2060000-0000-0000-0000-000000000001', 'fn-alpha',
    'Fn alpha', '{Colour}', 'new', null, 'none', 0, 'approved', 'active', '2026-01-01', 4.5, 30),
  ('c2070000-0000-0000-0000-000000000002', 'c2040000-0000-0000-0000-000000000001',
    'c2050000-0000-0000-0000-000000000002', 'c2060000-0000-0000-0000-000000000002', 'fn-bravo',
    'Fn bravo', '{}', 'refurbished', 'A', 'seller', 6, 'non_pta', 'active', '2026-01-02', 3.0, 20),
  ('c2070000-0000-0000-0000-000000000003', 'c2040000-0000-0000-0000-000000000001',
    'c2050000-0000-0000-0000-000000000002', 'c2060000-0000-0000-0000-000000000001', 'fn-charlie',
    'Fn charlie', '{}', 'used', null, 'brand_official', 12, 'not_required', 'active', '2026-01-03', 4.0, 10),
  ('c2070000-0000-0000-0000-000000000004', 'c2040000-0000-0000-0000-000000000001',
    'c2050000-0000-0000-0000-000000000002', null, 'fn-draft',
    'Fn draft', '{}', 'new', null, 'none', 0, 'approved', 'draft', null, 0, 0);

insert into public.product_variants (id, product_id, sku, option_values, price_minor, compare_at_minor, stock_on_hand, is_active) values
  ('c2080000-0000-0000-0000-000000000001', 'c2070000-0000-0000-0000-000000000001', 'FN-A1', '{Black}', 300000, 3000000, 5, true),
  ('c2080000-0000-0000-0000-000000000005', 'c2070000-0000-0000-0000-000000000001', 'FN-A2', '{Gold}', 900000, null, 5, false),
  ('c2080000-0000-0000-0000-000000000002', 'c2070000-0000-0000-0000-000000000002', 'FN-B1', '{}', 100000, 9000000, 0, true),
  ('c2080000-0000-0000-0000-000000000003', 'c2070000-0000-0000-0000-000000000003', 'FN-C1', '{}', 200000, null, 2, true),
  ('c2080000-0000-0000-0000-000000000004', 'c2070000-0000-0000-0000-000000000004', 'FN-D1', '{}', 100000, null, 2, true);

insert into public.product_images (product_id, variant_id, storage_key, position, width, height, alt_text) values
  ('c2070000-0000-0000-0000-000000000001', null, 'test/fn-a-0', 0, 10, 10, 'Front'),
  ('c2070000-0000-0000-0000-000000000001', 'c2080000-0000-0000-0000-000000000005', 'test/fn-a-gold', 1, 10, 10, 'Gold');

insert into public.product_specs (product_id, attribute_id, value_number) values
  ('c2070000-0000-0000-0000-000000000001', 'c20a0000-0000-0000-0000-000000000001', 8),
  ('c2070000-0000-0000-0000-000000000002', 'c20a0000-0000-0000-0000-000000000001', 8),
  ('c2070000-0000-0000-0000-000000000003', 'c20a0000-0000-0000-0000-000000000001', 12);

-- 51 listed products sharing the word "zqfmany", for limits and relevance paging.
insert into public.products (id, store_id, category_id, slug, title, status)
select ('c2070000-0000-0000-0001-' || lpad(g::text, 12, '0'))::uuid, 'c2040000-0000-0000-0000-000000000001',
  'c2050000-0000-0000-0000-000000000003', 'fn-many-' || g, 'Zqfmany item ' || g, 'active'
from generate_series(1, 51) g;
insert into public.product_variants (product_id, sku, price_minor, stock_on_hand)
select ('c2070000-0000-0000-0001-' || lpad(g::text, 12, '0'))::uuid, 'FN-M' || g, 1000 * g, 1
from generate_series(1, 51) g;

create function pg_temp.slugs(p_page jsonb) returns text[] language sql as $$
  select coalesce(array_agg(i ->> 'slug' order by o), '{}') from jsonb_array_elements(p_page -> 'items') with ordinality t(i, o)
$$;

set local role anon;

select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf')),
  array['fn-alpha', 'fn-bravo', 'fn-charlie'], 'popular is the default sort; the draft is left out');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-root')),
  array['fn-alpha', 'fn-bravo', 'fn-charlie'], 'a category includes its descendants');
select is(public.list_products(p_category_slug => 'fn-nowhere'),
  '{"items": [], "next_cursor": null}'::jsonb, 'an unknown category is an empty page');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_sort => 'newest')),
  array['fn-charlie', 'fn-bravo', 'fn-alpha'], 'newest sorts by publication');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_sort => 'price_asc')),
  array['fn-bravo', 'fn-charlie', 'fn-alpha'], 'price_asc sorts by the derived price');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_sort => 'price_desc')),
  array['fn-alpha', 'fn-charlie', 'fn-bravo'], 'price_desc reverses it');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_sort => 'rating')),
  array['fn-alpha', 'fn-charlie', 'fn-bravo'], 'rating sorts by average rating');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_brand_slugs => '{fn-brand-a}')),
  array['fn-alpha', 'fn-charlie'], 'brand filter');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_min_price_minor => 150000)),
  array['fn-alpha', 'fn-charlie'], 'minimum price filter');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_max_price_minor => 150000)),
  array['fn-bravo'], 'maximum price filter');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_in_stock_only => true)),
  array['fn-alpha', 'fn-charlie'], 'in-stock filter');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_conditions => '{refurbished}')),
  array['fn-bravo'], 'condition filter');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_warranty_types => '{seller}')),
  array['fn-bravo'], 'warranty filter');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_pta_approved_only => true)),
  array['fn-alpha'], 'PTA filter');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_min_rating => 4)),
  array['fn-alpha', 'fn-charlie'], 'minimum rating filter');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_specs => '{"fn_ram": ["8"]}')),
  array['fn-alpha', 'fn-bravo'], 'spec filter matches a numeric value given as text');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_specs => '{"fn_ram": [12, "8"]}')),
  array['fn-alpha', 'fn-bravo', 'fn-charlie'], 'spec filter matches any of its values');
select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_specs => '{"fn_ram": ["8"], "fn_other": ["x"]}')),
  '{}'::text[], 'every requested attribute must match');

select is(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_limit => 2)),
  array['fn-alpha', 'fn-bravo'], 'first page');
select is(
  pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_limit => 2,
    p_cursor => public.list_products(p_category_slug => 'fn-leaf', p_limit => 2) ->> 'next_cursor')),
  array['fn-charlie'], 'the cursor continues after the last item');
select is(
  public.list_products(p_category_slug => 'fn-leaf', p_limit => 2,
    p_cursor => public.list_products(p_category_slug => 'fn-leaf', p_limit => 2) ->> 'next_cursor') -> 'next_cursor',
  'null'::jsonb, 'the last page has no cursor');
select is(cardinality(pg_temp.slugs(public.list_products(p_category_slug => 'fn-leaf', p_limit => 0))),
  1, 'the limit is clamped up to 1');
select is(cardinality(pg_temp.slugs(public.list_products(p_category_slug => 'fn-many', p_limit => 1000))),
  50, 'the limit is clamped down to 50');

select throws_ok($$ select public.list_products(p_sort => 'bogus') $$,
  '22023', 'unknown sort', 'an unknown sort is refused without echoing it');
select throws_ok($$ select public.list_products(p_sort => 'relevance') $$,
  '22023', null, 'relevance needs a query');
select throws_ok($$ select public.list_products(p_query => repeat('a', 201)) $$,
  '22023', null, 'a query over 200 characters is refused');
select throws_ok($$ select public.list_products(p_brand_slugs => array(select 'b' || g from generate_series(1, 21) g)) $$,
  '22023', null, 'more than 20 brands are refused');
select throws_ok($$ select public.list_products(p_brand_slugs => array[repeat('b', 61)]) $$,
  '22023', null, 'a brand slug over 60 characters is refused');
select throws_ok($$ select public.list_products(p_min_price_minor => -1) $$,
  '22023', null, 'a negative price is refused');
select throws_ok($$ select public.list_products(p_min_rating => 6) $$,
  '22023', null, 'a rating above 5 is refused');
select throws_ok($$ select public.list_products(p_specs => '["fn_ram"]') $$,
  '22023', null, 'specs must be an object');
select throws_ok($$ select public.list_products(p_specs => jsonb_build_object(repeat('k', 41), jsonb_build_array('1'))) $$,
  '22023', null, 'a spec key over 40 characters is refused');
select throws_ok($$ select public.list_products(p_specs => jsonb_build_object('fn_ram', jsonb_build_array(repeat('9', 201)))) $$,
  '22023', null, 'a spec value over 200 characters is refused before any numeric cast');
select throws_ok($$ select public.list_products(p_specs => '{"fn_ram": [{"a": 1}]}') $$,
  '22023', null, 'a spec value must be a scalar');
select throws_ok($$ select public.list_products(p_specs => '{"fn_ram": "8"}') $$,
  '22023', null, 'spec values must be an array');
select throws_ok($$ select public.list_products(p_specs => '{"fn_ram": []}') $$,
  '22023', null, 'an empty spec value list is refused');
select throws_ok($$ select public.list_products(p_cursor => 'not a cursor!') $$,
  'EL100', null, 'a malformed cursor is EL100');
select throws_ok($$ select public.list_products(p_cursor => 'eyJ2IjogMn0') $$,
  'EL100', null, 'a cursor of another version is EL100');
select throws_ok(
  $$ select public.list_products(p_category_slug => 'fn-leaf', p_sort => 'newest',
       p_cursor => public.list_products(p_category_slug => 'fn-leaf', p_limit => 1) ->> 'next_cursor') $$,
  'EL100', null, 'a cursor issued for another sort is EL100');

select is(
  cardinality(pg_temp.slugs(public.list_products(p_query => 'zqfmany', p_sort => 'relevance', p_limit => 50))),
  50, 'relevance returns a full page');
select is(
  cardinality(pg_temp.slugs(public.list_products(p_query => 'zqfmany', p_sort => 'relevance', p_limit => 50,
    p_cursor => public.list_products(p_query => 'zqfmany', p_sort => 'relevance', p_limit => 50) ->> 'next_cursor'))),
  1, 'the next relevance page holds the rest');
select is(
  public.list_products(p_query => 'zqfmany', p_sort => 'relevance',
    p_cursor => private.encode_page_cursor('relevance', '400', gen_random_uuid())),
  '{"items": [], "next_cursor": null}'::jsonb, 'nothing is served past 400 rows');
select is(
  public.list_products(p_query => 'zqfmany', p_sort => 'relevance', p_limit => 50,
    p_cursor => private.encode_page_cursor('relevance', '390', gen_random_uuid())) -> 'next_cursor',
  'null'::jsonb, 'a page reaching row 400 has no cursor');
select throws_ok(
  $$ select public.list_products(p_query => 'zqfmany', p_sort => 'relevance',
       p_cursor => private.encode_page_cursor('relevance', '401', gen_random_uuid())) $$,
  'EL100', null, 'an offset beyond the cap is EL100');

select is(
  (select array_agg(k order by k) from jsonb_object_keys(public.catalog_home()) k),
  array['deals', 'new_arrivals', 'popular'], 'catalog_home returns its three rails');
select ok(
  public.catalog_home() -> 'deals' @> '[{"slug": "fn-alpha"}]', 'the deep discount is a deal');
select ok(
  not exists (
    select 1 from jsonb_each(public.catalog_home()) r, jsonb_array_elements(r.value) c
    where (c ->> 'in_stock')::boolean is not true
  ), 'every rail holds in-stock products only (the bigger out-of-stock discount is left out)');

select is(public.catalog_facets('fn-leaf') -> 'product_count', '3'::jsonb, 'facets count the listed products');
select is(public.catalog_facets('fn-leaf') -> 'price', '{"min_minor": 100000, "max_minor": 300000}'::jsonb,
  'facets give the price range');
select is(public.catalog_facets('fn-leaf') -> 'brands',
  '[{"slug": "fn-brand-a", "name": "Fn Brand A", "count": 2}, {"slug": "fn-brand-b", "name": "Fn Brand B", "count": 1}]'::jsonb,
  'facets count brands');
select is(public.catalog_facets('fn-leaf') #> '{specs,0,values}',
  '[{"value": "8", "count": 2}, {"value": "12", "count": 1}]'::jsonb, 'facets count spec values in numeric order');
select is(public.catalog_facets('fn-leaf') -> 'in_stock_count', '2'::jsonb, 'facets count in-stock matches');
select is(public.catalog_facets('fn-leaf') -> 'pta_approved_count', '1'::jsonb, 'facets count PTA-approved matches');
select is(public.catalog_facets('fn-many') -> 'pta_approved_count', '0'::jsonb,
  'a scope of products that need no PTA has no PTA-approved matches');
select ok(public.catalog_facets('fn-leaf') -> 'conditions'
    @> '[{"value": "new", "count": 1}, {"value": "refurbished", "count": 1}, {"value": "used", "count": 1}]'::jsonb
  and jsonb_array_length(public.catalog_facets('fn-leaf') -> 'conditions') = 3,
  'facets count only the conditions present');
select ok(public.catalog_facets('fn-leaf') -> 'warranties'
    @> '[{"value": "none", "count": 1}, {"value": "seller", "count": 1}, {"value": "brand_official", "count": 1}]'::jsonb
  and jsonb_array_length(public.catalog_facets('fn-leaf') -> 'warranties') = 3,
  'facets count only the warranty types present');
select is(public.catalog_facets('fn-leaf') -> 'ratings',
  '[{"min": 4, "count": 2}, {"min": 3, "count": 3}, {"min": 2, "count": 3}, {"min": 1, "count": 3}]'::jsonb,
  'facets count matches rated at least each whole star');
select is(public.catalog_facets('fn-many', 'zqfmany item 7') -> 'product_count', '1'::jsonb,
  'facets follow the query');
select is(public.catalog_facets() -> 'specs', '[]'::jsonb,
  'without a category or a query there are no spec facets');
select ok((public.catalog_facets() ->> 'product_count')::integer > 0 and public.catalog_facets() -> 'brands' <> '[]'::jsonb,
  '... but the count, price range and brands still come back');

select is(public.count_products('fn-leaf'), 3, 'the count covers the listed products in scope');
select is(public.count_products('fn-leaf', p_in_stock_only => true),
  jsonb_array_length(public.list_products(p_category_slug => 'fn-leaf', p_in_stock_only => true) -> 'items'),
  'the count follows a filter exactly as the list does');
select is(public.count_products('fn-leaf', p_pta_approved_only => true, p_conditions => '{new}'), 1,
  'the count applies every filter together');
select is(public.count_products('fn-no-such-category'), 0, 'an unknown category counts nothing');
select throws_ok($$ select public.count_products(p_min_rating => 6) $$, '22023', 'invalid filter',
  'the count refuses what the list refuses');

-- One row per filter combination, each small enough for one 50-row page, so the list's length is
-- its full count; a mismatch names the combination.
select is(
  public.count_products(
    p_category_slug => c.category, p_brand_slugs => c.brands, p_min_price_minor => c.min_price,
    p_max_price_minor => c.max_price, p_in_stock_only => c.in_stock, p_conditions => c.conditions,
    p_warranty_types => c.warranties, p_pta_approved_only => c.pta, p_min_rating => c.min_rating,
    p_specs => c.specs, p_query => c.query),
  jsonb_array_length(public.list_products(
    p_category_slug => c.category, p_brand_slugs => c.brands, p_min_price_minor => c.min_price,
    p_max_price_minor => c.max_price, p_in_stock_only => c.in_stock, p_conditions => c.conditions,
    p_warranty_types => c.warranties, p_pta_approved_only => c.pta, p_min_rating => c.min_rating,
    p_specs => c.specs, p_query => c.query, p_limit => 50) -> 'items'),
  'count_products equals list_products: ' || c.name)
from (values
  ('no filters', 'fn-leaf', null::text[], null::bigint, null::bigint, false,
    null::public.product_condition[], null::public.warranty_type[], false, null::numeric, null::jsonb, null::text),
  ('brands', 'fn-leaf', '{fn-brand-a}', null, null, false, null, null, false, null, null, null),
  ('a price range', 'fn-leaf', null, 150000, 250000, false, null, null, false, null, null, null),
  ('in stock', 'fn-leaf', null, null, null, true, null, null, false, null, null, null),
  ('conditions', 'fn-leaf', null, null, null, false, '{new,used}', null, false, null, null, null),
  ('warranty types', 'fn-leaf', null, null, null, false, null, '{seller,brand_official}', false, null, null, null),
  ('PTA', 'fn-leaf', null, null, null, false, null, null, true, null, null, null),
  ('minimum rating', 'fn-leaf', null, null, null, false, null, null, false, 4, null, null),
  ('specs', 'fn-leaf', null, null, null, false, null, null, false, null, '{"fn_ram": ["8"]}', null),
  ('a query', null, null, null, null, false, null, null, false, null, null, 'zqfmany item 7'),
  ('a query within a category', 'fn-many', null, null, null, false, null, null, false, null, null, 'zqfmany item 7'),
  ('a query outside the category', 'fn-leaf', null, null, null, false, null, null, false, null, null, 'zqfmany'),
  ('a query with a price filter', null, null, null, 40000, true, null, null, false, null, null, 'zqfmany'),
  ('several filters combined', 'fn-leaf', '{fn-brand-a}', 100000, null, true, '{new,used}', null, false, 4,
    '{"fn_ram": ["8"]}', null),
  ('filters that match nothing', 'fn-leaf', null, null, null, false, '{refurbished}', null, true, null, null, null)
) as c(name, category, brands, min_price, max_price, in_stock, conditions, warranties, pta, min_rating, specs, query);

select is(public.get_product('fn-alpha') ->> 'slug', 'fn-alpha', 'a listed product has a page');
select is(public.get_product('fn-alpha') -> 'images', '[{"storage_key": "test/fn-a-0", "width": 10, "height": 10, "alt_text": "Front", "placeholder_color": null, "variant_id": null}]'::jsonb,
  'the page leaves out images of inactive variants');
select ok(
  not exists (select 1 from jsonb_array_elements(public.get_product('fn-alpha') -> 'variants') v where v ? 'stock_on_hand')
    and jsonb_array_length(public.get_product('fn-alpha') -> 'variants') = 1,
  'the page lists active variants only, without stock counts');
select ok(
  not (public.get_product('fn-alpha') -> 'similar' @> '[{"slug": "fn-alpha"}]'), 'similar products exclude itself');
select is(public.get_product('fn-draft'), null, 'an unlisted product has no page');
select is(public.get_product('fn-unknown'), null, 'an unknown product has no page');
select is(public.get_product(repeat('a', 141)), null, 'an over-long slug has no page');

select is(
  (select array_agg(c ->> 'slug' order by o) from jsonb_array_elements(public.product_cards(array[
    'c2070000-0000-0000-0000-000000000003', 'c2070000-0000-0000-0000-000000000001',
    'c2070000-0000-0000-0000-000000000004', 'c2070000-0000-0000-0000-000000000001', gen_random_uuid()
  ]::uuid[])) with ordinality t(c, o)),
  array['fn-charlie', 'fn-alpha'], 'cards keep the given order and drop unlisted, unknown and repeated ids');
select is(public.product_cards(null), '[]'::jsonb, 'no ids, no cards');
select throws_ok($$ select public.product_cards(array(select gen_random_uuid() from generate_series(1, 51))) $$,
  '22023', null, 'more than 50 ids are refused');

select is(
  (select array_agg(k order by k) from jsonb_object_keys(public.delivery_estimate('c2030000-0000-0000-0000-000000000001')) k),
  array['city', 'cod_available', 'currency', 'fee_minor', 'free_over_minor', 'max_date', 'min_date'],
  'an active city has an estimate');
select ok(
  (select bool_and(
     (select count(*) from generate_series((now() at time zone 'Asia/Karachi')::date + 1, (e ->> 'min_date')::date, '1 day') d
      where extract(isodow from d) <> 7) = 2
     and (select count(*) from generate_series((now() at time zone 'Asia/Karachi')::date + 1, (e ->> 'max_date')::date, '1 day') d
      where extract(isodow from d) <> 7) = 9
     and extract(isodow from (e ->> 'min_date')::date) <> 7
     and extract(isodow from (e ->> 'max_date')::date) <> 7)
   from (select public.delivery_estimate('c2030000-0000-0000-0000-000000000001') e) x),
  'dates count Monday-to-Saturday business days and never land on a Sunday');
select is(public.delivery_estimate('c2030000-0000-0000-0000-000000000002'), null, 'an inactive city has no estimate');
select is(public.delivery_estimate('c2030000-0000-0000-0000-000000000003'), null, 'a city in an inactive zone has no estimate');
select is(public.delivery_estimate(null), null, 'no city, no estimate');

reset role;

select * from finish();
rollback;
