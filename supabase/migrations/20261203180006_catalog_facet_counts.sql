-- catalog_facets also counts every fixed filter (stock, PTA, condition, warranty, rating), so the app
-- offers only filters that narrow the scope. Contract: docs/DATABASE.md → Catalog read model.

create or replace function public.catalog_facets(
  p_category_slug text default null,
  p_query text default null,
  p_correct boolean default true
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with scope as (
    select c.id from public.categories c where c.slug = p_category_slug
  ),
  search as (
    select private.search_tsquery(private.search_query_tokens(p_query, p_correct)) as q
    where p_query is not null
  ),
  listed as (
    select p.id, p.brand_id, p.price_minor, p.in_stock, p.pta_status, p.condition, p.warranty_type, p.rating_avg
    from public.products p
    where p.is_listed
      and (p_category_slug is null or p.category_path @> array[(select id from scope)])
      and (p_query is null or p.search_document @@ (select q from search))
  ),
  spec_values as (
    select
      a.key, a.label, a.unit, a.data_type,
      coalesce(ps.value_text, ps.value_number::text, ps.value_bool::text) as value,
      ps.value_number,
      count(distinct ps.product_id) as product_count
    from public.product_specs ps
    join listed l on l.id = ps.product_id
    join public.spec_attributes a on a.id = ps.attribute_id and a.is_filterable
    where (p_category_slug is not null or p_query is not null)
      and (p_category_slug is null or exists (
        -- The attribute belongs to the category's template or to one of its ancestors'.
        select 1
        from public.category_spec_attributes csa
        join public.categories pc on pc.id = (select id from scope)
        where csa.attribute_id = a.id
          and csa.category_id = any (pc.path)
      ))
    group by a.key, a.label, a.unit, a.data_type, value, ps.value_number
  )
  select pg_catalog.jsonb_build_object(
    'product_count', (select count(*) from listed),
    'price', (
      select pg_catalog.jsonb_build_object('min_minor', min(price_minor), 'max_minor', max(price_minor))
      from listed
    ),
    'in_stock_count', (select count(*) from listed where in_stock),
    'pta_approved_count', (select count(*) from listed where pta_status = 'approved'),
    'conditions', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('value', condition, 'count', n) order by condition)
      from (select condition, count(*) as n from listed group by condition) x
    ), '[]'::jsonb),
    'warranties', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('value', warranty_type, 'count', n) order by warranty_type)
      from (select warranty_type, count(*) as n from listed group by warranty_type) x
    ), '[]'::jsonb),
    -- Matches rated at least each whole star, the same test as list_products' p_min_rating.
    'ratings', (
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('min', stars, 'count', (select count(*) from listed where rating_avg >= stars))
        order by stars desc
      )
      from pg_catalog.generate_series(1, 4) stars
    ),
    'brands', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('slug', b.slug, 'name', b.name, 'count', x.product_count)
        order by x.product_count desc, b.name
      )
      from (select brand_id, count(*) as product_count from listed where brand_id is not null group by brand_id) x
      join public.brands b on b.id = x.brand_id
    ), '[]'::jsonb),
    'specs', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'key', s.key, 'label', s.label, 'unit', s.unit, 'data_type', s.data_type, 'values', s.value_list
        )
        order by s.label
      )
      from (
        select key, label, unit, data_type,
          pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object('value', value, 'count', product_count)
            order by value_number nulls last, value
          ) as value_list
        from spec_values
        group by key, label, unit, data_type
      ) s
    ), '[]'::jsonb)
  );
$$;
