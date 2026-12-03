-- Pins every function client roles can execute (ADR-029): a new grant, or a `public` function
-- left executable by Supabase's default privileges, fails here until it is reviewed and listed.
begin;

create extension if not exists pgtap with schema extensions;

select plan(7);

create temporary view app_functions as
select
  p.oid,
  n.nspname,
  (n.nspname || '.' || p.proname || '(' || pg_catalog.oidvectortypes(p.proargtypes) || ')')
    collate "default" as signature,
  p.prosecdef,
  p.proconfig
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private')
  and not exists (
    select 1 from pg_catalog.pg_depend d where d.objid = p.oid and d.deptype = 'e'
  );

select results_eq(
  $$ select signature from app_functions
     where has_function_privilege('anon', oid, 'execute') order by signature $$,
  $$ values
    ('private.decode_page_cursor(text, text)'),
    ('private.encode_page_cursor(text, text, uuid)'),
    ('private.price_cart(jsonb, uuid)'),
    ('private.product_card(products)'),
    ('private.search_query_tokens(text, boolean)'),
    ('private.search_tsquery(text[])'),
    ('private.validate_cart_lines(jsonb)'),
    ('public.catalog_facets(text, text, boolean)'),
    ('public.catalog_home()'),
    ('public.correct_search_query(text)'),
    ('public.count_products(text, text[], bigint, bigint, boolean, product_condition[], warranty_type[], boolean, numeric, jsonb, text, boolean)'),
    ('public.delivery_estimate(uuid)'),
    ('public.get_product(text)'),
    ('public.list_products(text, text[], bigint, bigint, boolean, product_condition[], warranty_type[], boolean, numeric, jsonb, text, boolean, text, text, integer)'),
    ('public.product_cards(uuid[])'),
    ('public.quote_cart(jsonb, uuid)'),
    ('public.search_suggestions(text)') $$,
  'anon executes exactly the catalog, search and guest-cart functions');

select results_eq(
  $$ select signature from app_functions
     where has_function_privilege('authenticated', oid, 'execute') order by signature $$,
  $$ values
    ('private.decode_page_cursor(text, text)'),
    ('private.delete_account()'),
    ('private.encode_page_cursor(text, text, uuid)'),
    ('private.order_status_group(order_status)'),
    ('private.place_order(uuid, uuid, bigint)'),
    ('private.price_cart(jsonb, uuid)'),
    ('private.product_card(products)'),
    ('private.search_query_tokens(text, boolean)'),
    ('private.search_tsquery(text[])'),
    ('private.validate_cart_lines(jsonb)'),
    ('public.cart_add(uuid, integer, uuid)'),
    ('public.cart_set_quantity(uuid, integer, uuid)'),
    ('public.catalog_facets(text, text, boolean)'),
    ('public.catalog_home()'),
    ('public.checkout_quote(uuid)'),
    ('public.correct_search_query(text)'),
    ('public.count_products(text, text[], bigint, bigint, boolean, product_condition[], warranty_type[], boolean, numeric, jsonb, text, boolean)'),
    ('public.delete_account()'),
    ('public.delivery_estimate(uuid)'),
    ('public.get_cart(uuid)'),
    ('public.get_checkout(uuid)'),
    ('public.get_order(uuid)'),
    ('public.get_product(text)'),
    ('public.list_orders(text, text, integer)'),
    ('public.list_products(text, text[], bigint, bigint, boolean, product_condition[], warranty_type[], boolean, numeric, jsonb, text, boolean, text, text, integer)'),
    ('public.list_wishlist(text, integer)'),
    ('public.merge_cart(jsonb, uuid)'),
    ('public.order_counts()'),
    ('public.place_order(uuid, uuid, bigint)'),
    ('public.product_cards(uuid[])'),
    ('public.quote_cart(jsonb, uuid)'),
    ('public.search_suggestions(text)') $$,
  'authenticated executes exactly the anon set plus the account functions');

select is_empty(
  $$ select signature from app_functions
     where nspname = 'private' and has_function_privilege('public', oid, 'execute') $$,
  'no private function is executable through PUBLIC');

select is_empty(
  $$ select signature from app_functions where nspname = 'public' and prosecdef $$,
  'no security definer function lives in public');

select is_empty(
  $$ select signature from app_functions
     where prosecdef and not (proconfig @> array['search_path=""']) $$,
  'every security definer function pins an empty search_path');

select is_empty(
  $$ select c.relname, r.role
     from pg_catalog.pg_class c
     join pg_catalog.pg_namespace n on n.oid = c.relnamespace
     cross join (values ('anon'), ('authenticated')) r(role)
     where n.nspname = 'private'
       and has_table_privilege(r.role, c.oid, 'select, insert, update, delete, truncate, references, trigger') $$,
  'client roles have no privileges on any private table');

select results_eq(
  $$ select r.role, has_schema_privilege(r.role, 'private', 'usage')
     from (values ('anon'), ('authenticated'), ('public')) r(role) order by r.role $$,
  $$ values ('anon', true), ('authenticated', true), ('public', false) $$,
  'private schema usage is granted to client roles only (for the pinned functions)');

select * from finish();
rollback;
