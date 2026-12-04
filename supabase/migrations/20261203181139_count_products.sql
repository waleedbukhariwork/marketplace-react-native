-- count_products: how many listed products match the filters list_products applies, so a listing's
-- count follows its filters. Contract: docs/DATABASE.md → Catalog read model.

-- Stops at 1001 rows: the app shows "1,000+" beyond 1000, so counting further is waste.
create function public.count_products(
  p_category_slug text default null,
  p_brand_slugs text[] default null,
  p_min_price_minor bigint default null,
  p_max_price_minor bigint default null,
  p_in_stock_only boolean default false,
  p_conditions public.product_condition[] default null,
  p_warranty_types public.warranty_type[] default null,
  p_pta_approved_only boolean default false,
  p_min_rating numeric default null,
  p_specs jsonb default null,
  p_query text default null,
  p_correct boolean default true
)
returns integer
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  c_max_count constant integer := 1001;
  v_category_id uuid;
  v_tsquery tsquery;
begin
  -- The bounds list_products applies, so a count is never computed for what a list refuses.
  if coalesce(cardinality(p_brand_slugs), 0) > 20
    or exists (select 1 from pg_catalog.unnest(p_brand_slugs) b(slug) where char_length(b.slug) > 60)
    or coalesce(cardinality(p_conditions), 0) > 4
    or coalesce(cardinality(p_warranty_types), 0) > 4
    or (p_min_price_minor is not null and p_min_price_minor < 0)
    or (p_max_price_minor is not null and p_max_price_minor < 0)
    or (p_min_rating is not null and (p_min_rating < 0 or p_min_rating > 5))
  then
    raise exception 'invalid filter' using errcode = '22023';
  end if;
  if p_specs is not null and (
    pg_catalog.jsonb_typeof(p_specs) <> 'object'
    or (select count(*) from pg_catalog.jsonb_object_keys(p_specs)) > 10
    or exists (
      select 1 from pg_catalog.jsonb_each(p_specs) f
      where char_length(f.key) > 40
        or case
          when pg_catalog.jsonb_typeof(f.value) <> 'array' then true
          else pg_catalog.jsonb_array_length(f.value) not between 1 and 20
            or exists (
              select 1 from pg_catalog.jsonb_array_elements(f.value) v
              where pg_catalog.jsonb_typeof(v) not in ('string', 'number', 'boolean')
                or char_length(v #>> '{}') > 200
            )
        end
    )
  ) then
    raise exception 'invalid spec filter' using errcode = '22023';
  end if;

  if p_query is not null then
    v_tsquery := private.search_tsquery(private.search_query_tokens(p_query, p_correct));
    if v_tsquery is null then
      return 0;
    end if;
  end if;
  if p_category_slug is not null then
    select c.id into v_category_id from public.categories c where c.slug = p_category_slug;
    if v_category_id is null then
      return 0;
    end if;
  end if;

  return (
    select count(*)
    from (
      select 1
      from public.products p
      where p.is_listed
        and (v_tsquery is null or p.search_document @@ v_tsquery)
        and (v_category_id is null or p.category_path @> array[v_category_id])
        and (p_brand_slugs is null
          or p.brand_id in (select b.id from public.brands b where b.slug = any (p_brand_slugs)))
        and (p_min_price_minor is null or p.price_minor >= p_min_price_minor)
        and (p_max_price_minor is null or p.price_minor <= p_max_price_minor)
        and (not coalesce(p_in_stock_only, false) or p.in_stock)
        and (p_conditions is null or p.condition = any (p_conditions))
        and (p_warranty_types is null or p.warranty_type = any (p_warranty_types))
        and (not coalesce(p_pta_approved_only, false) or p.pta_status = 'approved')
        and (p_min_rating is null or p.rating_avg >= p_min_rating)
        and (p_specs is null or not exists (
          select 1
          from pg_catalog.jsonb_each(p_specs) f
          where not exists (
            select 1
            from public.product_specs ps
            join public.spec_attributes a on a.id = ps.attribute_id
            cross join pg_catalog.jsonb_array_elements_text(f.value) wanted(value)
            where ps.product_id = p.id
              and a.key = f.key
              and (
                ps.value_text = wanted.value
                or (wanted.value ~ '^-?[0-9]+(\.[0-9]+)?$' and ps.value_number = wanted.value::numeric)
                or (wanted.value in ('true', 'false') and ps.value_bool = wanted.value::boolean)
              )
          )
        ))
      limit c_max_count
    ) matches
  );
end;
$$;

revoke all on function
  public.count_products(text, text[], bigint, bigint, boolean, public.product_condition[], public.warranty_type[], boolean, numeric, jsonb, text, boolean)
from public;
grant execute on function
  public.count_products(text, text[], bigint, bigint, boolean, public.product_condition[], public.warranty_type[], boolean, numeric, jsonb, text, boolean)
to anon, authenticated;
