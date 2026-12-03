-- pgTAP: the search document, the lexicon of listed words, typo correction and suggestions.
begin;

create extension if not exists pgtap with schema extensions;

select plan(41);

-- ---------------------------------------------------------------------------
-- Fixtures (superuser)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('c3010000-0000-0000-0000-000000000001', 'search-vendor@test.local',
    '{"full_name": "Search Vendor", "account_type": "vendor"}');
insert into public.stores (id, owner_id, store_name, slug, status) values
  ('c3040000-0000-0000-0000-000000000001', 'c3010000-0000-0000-0000-000000000001',
    'Search Store', 'search-store', 'active');
insert into public.categories (id, parent_id, slug, name) values
  ('c3050000-0000-0000-0000-000000000001', null, 'zqw-shelf', 'Zqwshelf');
insert into public.spec_attributes (id, key, label, data_type) values
  ('c30a0000-0000-0000-0000-000000000001', 'zqw_finish', 'Finish', 'text');

insert into public.products (id, store_id, category_id, slug, title, status) values
  ('c3070000-0000-0000-0000-000000000001', 'c3040000-0000-0000-0000-000000000001',
    'c3050000-0000-0000-0000-000000000001', 'zqw-one', 'Zqwalpha Zqwbeta', 'active'),
  ('c3070000-0000-0000-0000-000000000002', 'c3040000-0000-0000-0000-000000000001',
    'c3050000-0000-0000-0000-000000000001', 'zqw-two', 'Zqwalpha Zqwgamma', 'active'),
  ('c3070000-0000-0000-0000-000000000003', 'c3040000-0000-0000-0000-000000000001',
    'c3050000-0000-0000-0000-000000000001', 'zqw-secret', 'Zqwsecret', 'draft');
insert into public.product_variants (product_id, sku, price_minor, stock_on_hand) values
  ('c3070000-0000-0000-0000-000000000001', 'ZQW-1', 1000, 1),
  ('c3070000-0000-0000-0000-000000000002', 'ZQW-2', 1000, 1),
  ('c3070000-0000-0000-0000-000000000003', 'ZQW-3', 1000, 1);
insert into public.product_specs (product_id, attribute_id, value_text) values
  ('c3070000-0000-0000-0000-000000000001', 'c30a0000-0000-0000-0000-000000000001', 'Zqwmatte');

create function pg_temp.lexicon() returns text language sql as $$
  select coalesce(string_agg(word || ':' || doc_count, ' ' order by word), '')
  from private.search_words where word like 'zqw%'
$$;

-- ---------------------------------------------------------------------------
-- Lexicon: the words of listed products, with exact document counts
-- ---------------------------------------------------------------------------
select is(pg_temp.lexicon(), 'zqwalpha:2 zqwbeta:1 zqwgamma:1 zqwmatte:1 zqwshelf:2',
  'listed products contribute their words; the draft does not');

update public.products set status = 'draft' where id = 'c3070000-0000-0000-0000-000000000001';
select is(pg_temp.lexicon(), 'zqwalpha:1 zqwgamma:1 zqwshelf:1',
  'unlisting decrements shared words and removes words no listed product has');

update public.products set status = 'draft' where id = 'c3070000-0000-0000-0000-000000000002';
select is(pg_temp.lexicon(), '', 'the last product''s words leave with it');

update public.products set status = 'active'
where id in ('c3070000-0000-0000-0000-000000000001', 'c3070000-0000-0000-0000-000000000002');
update public.products set title = 'Zqwalpha Zqwdelta' where id = 'c3070000-0000-0000-0000-000000000001';
select is(pg_temp.lexicon(), 'zqwalpha:2 zqwdelta:1 zqwgamma:1 zqwmatte:1 zqwshelf:2',
  'relisting adds the words back and a title change swaps them');

select is_empty(
  $$ select w.word from private.search_words w
     full join (
       select x.word, count(*)::integer as n
       from public.products p, unnest(tsvector_to_array(p.search_document)) x(word)
       where p.is_listed group by x.word
     ) r on r.word = w.word
     where w.doc_count is distinct from r.n $$,
  'the whole lexicon equals a recount of listed products');

-- ---------------------------------------------------------------------------
-- Inactive spec attributes are not searchable
-- ---------------------------------------------------------------------------
update public.spec_attributes set is_active = false where id = 'c30a0000-0000-0000-0000-000000000001';
select ok(
  (select not (search_document @@ to_tsquery('simple', 'zqwmatte'))
   from public.products where id = 'c3070000-0000-0000-0000-000000000001'),
  'deactivating an attribute removes its values from the search document');
select is(pg_temp.lexicon(), 'zqwalpha:2 zqwdelta:1 zqwgamma:1 zqwshelf:2', '... and from the lexicon');

update public.spec_attributes set is_active = true where id = 'c30a0000-0000-0000-0000-000000000001';
select ok(
  (select search_document @@ to_tsquery('simple', 'zqwmatte')
   from public.products where id = 'c3070000-0000-0000-0000-000000000001'),
  'reactivating it indexes them again');

-- ---------------------------------------------------------------------------
-- Searching as anon
-- ---------------------------------------------------------------------------
set local role anon;

select throws_ok($$ select word from private.search_words $$, '42501', null, 'anon cannot read the lexicon');

select is(
  (select array_agg(i ->> 'slug' order by i ->> 'slug') from jsonb_array_elements(public.list_products(p_query => 'zqwalpha') -> 'items') i),
  array['zqw-one', 'zqw-two'], 'a query matches title words');
select is(
  (select array_agg(i ->> 'slug') from jsonb_array_elements(public.list_products(p_query => 'zqwalpha zqwdel') -> 'items') i),
  array['zqw-one'], 'the last word matches as a prefix');
select is(
  (select array_agg(i ->> 'slug') from jsonb_array_elements(public.list_products(p_query => 'zqwmatte') -> 'items') i),
  array['zqw-one'], 'a query matches spec values');
select is(
  (select array_agg(i ->> 'slug' order by i ->> 'slug') from jsonb_array_elements(public.list_products(p_query => 'zqwshelf') -> 'items') i),
  array['zqw-one', 'zqw-two'], 'a query matches category names');
select is(public.list_products(p_query => '&|!:*()'), '{"items": [], "next_cursor": null}'::jsonb,
  'text without searchable characters matches nothing, and query syntax is never parsed');
select is(public.list_products(p_query => 'zqwsecret') -> 'items', '[]'::jsonb, 'a draft is not found');

select is(public.correct_search_query('zqwalpga zqwdelta'), 'zqwalpha zqwdelta', 'a typo is corrected');
select is(
  (select array_agg(i ->> 'slug') from jsonb_array_elements(public.list_products(p_query => 'zqwalpga zqwdelta') -> 'items') i),
  array['zqw-one'], 'list_products searches the corrected words');
select is(public.list_products(p_query => 'zqwalpga zqwdelta', p_correct => false) -> 'items', '[]'::jsonb,
  'p_correct = false searches the words as typed');
select is(public.correct_search_query('zqwalpha zqwdelta'), null, 'known words are not corrected');
select is(public.correct_search_query('zqwalph4 zqwdelta'), null, 'words with digits are never corrected');
select is(public.correct_search_query('zqwsecrex'), null, 'a hidden product''s words are never offered');
select is(public.correct_search_query(null), null, 'no query, no correction');

select is(public.search_suggestions('z'),
  '{"queries": [], "category": null, "products": []}'::jsonb, 'one character gets no suggestions');
select throws_ok($$ select public.search_suggestions(repeat('z', 201)) $$, '22023', null,
  'suggestions refuse a query over 200 characters');
select throws_ok($$ select public.correct_search_query(repeat('z', 201)) $$, '22023', null,
  'correction refuses a query over 200 characters');
select throws_ok($$ select public.catalog_facets(null, repeat('z', 201), true) $$, '22023', null,
  'facets refuse a query over 200 characters');
select is(public.search_suggestions('zqwalpha zqwd') -> 'queries', '["Zqwalpha Zqwdelta"]'::jsonb,
  'suggestions complete titles');
select is(public.search_suggestions('zqwalpha') -> 'category', '{"slug": "zqw-shelf", "name": "Zqwshelf"}'::jsonb,
  'suggestions name the category with the most matches');
select is(jsonb_array_length(public.search_suggestions('zqwalpha') -> 'products'), 2,
  'suggestions include matching product cards');

reset role;

-- ---------------------------------------------------------------------------
-- Queries split like documents: decimals stay whole, hyphens separate words
-- ---------------------------------------------------------------------------
insert into public.categories (id, parent_id, slug, name) values
  ('c3050000-0000-0000-0000-000000000002', null, 'zqx-shelf', 'Zqxshelf');
insert into public.products (id, store_id, category_id, slug, title, status) values
  ('c3070000-0000-0000-0000-000000000004', 'c3040000-0000-0000-0000-000000000001',
    'c3050000-0000-0000-0000-000000000002', 'zqx-phone', 'Zqxphone 6.1 inch', 'active'),
  ('c3070000-0000-0000-0000-000000000005', 'c3040000-0000-0000-0000-000000000001',
    'c3050000-0000-0000-0000-000000000002', 'zqx-laptop', 'Zqxbook RTX-4050', 'active'),
  ('c3070000-0000-0000-0000-000000000006', 'c3040000-0000-0000-0000-000000000001',
    'c3050000-0000-0000-0000-000000000002', 'zqx-model', 'Zqxgalaxy A56-5G', 'active');
insert into public.product_variants (product_id, sku, price_minor, stock_on_hand) values
  ('c3070000-0000-0000-0000-000000000004', 'ZQX-1', 1000, 1),
  ('c3070000-0000-0000-0000-000000000005', 'ZQX-2', 1000, 1),
  ('c3070000-0000-0000-0000-000000000006', 'ZQX-3', 1000, 1);

create function pg_temp.found(p_query text) returns text[] language sql as $$
  select array_agg(i ->> 'slug' order by i ->> 'slug')
  from jsonb_array_elements(public.list_products(p_category_slug => 'zqx-shelf', p_query => p_query) -> 'items') i
$$;

set local role anon;
select is(pg_temp.found('6.1 inch'), array['zqx-phone'], 'a decimal in the query matches the document''s decimal');
select is(pg_temp.found('6.1'), array['zqx-phone'], '... also as the word being typed');
select is(pg_temp.found('rtx 4050'), array['zqx-laptop'], 'a hyphenated model in a title matches its parts');
select is(pg_temp.found('rtx-4050'), array['zqx-laptop'], '... and the hyphenated form');
select is(pg_temp.found('a56-5g'), array['zqx-model'], 'a hyphenated query matches');
select is(pg_temp.found('a56 5g'), array['zqx-model'], '... and so do its parts');
reset role;

select is(private.search_query_tokens($$'6.1':* | !zq & (a56-5g) \ c++$$, false), array['6.1', 'zq', 'a56', '5g', 'c'],
  'query syntax, quotes and backslashes never become tokens');
select is(private.search_tsquery(array['x'' | y', '6.1', 'a:*', 'ok']), $$'6.1' & 'ok':*$$::tsquery,
  'the tsquery is built from safe lexemes only, whoever passes the tokens');

-- ---------------------------------------------------------------------------
-- Statements that change many products keep the lexicon exact
-- ---------------------------------------------------------------------------
create function pg_temp.zqx_lexicon() returns text language sql as $$
  select coalesce(string_agg(word || ':' || doc_count, ' ' order by word), '')
  from private.search_words where word like 'zqx%'
$$;

select is(pg_temp.zqx_lexicon(), 'zqxbook:1 zqxgalaxy:1 zqxphone:1 zqxshelf:3', 'three listed products, one shared word');
update public.products set status = 'draft'
where id in ('c3070000-0000-0000-0000-000000000004', 'c3070000-0000-0000-0000-000000000005',
  'c3070000-0000-0000-0000-000000000006');
select is(pg_temp.zqx_lexicon(), '', 'unlisting all three in one statement removes their words');
update public.products set status = 'active'
where id in ('c3070000-0000-0000-0000-000000000004', 'c3070000-0000-0000-0000-000000000005');
select is(pg_temp.zqx_lexicon(), 'zqxbook:1 zqxphone:1 zqxshelf:2', 'relisting two in one statement counts each word once per product');
select is_empty(
  $$ select w.word from private.search_words w
     full join (
       select x.word, count(*)::integer as n
       from public.products p, unnest(tsvector_to_array(p.search_document)) x(word)
       where p.is_listed group by x.word
     ) r on r.word = w.word
     where w.doc_count is distinct from r.n $$,
  'after bulk statements the lexicon still equals a recount');

select * from finish();
rollback;
