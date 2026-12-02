-- =============================================================================
-- Electra Marketplace: product detail and delivery estimates
--
-- Delivery reference data (zones and cities), each store's city, and the read functions behind
-- the product page. Same security model as the catalog (20261202110125_catalog.sql):
--   * Reference tables are read-only for clients: public read of active rows, no client writes.
--   * Every function here is `security invoker`, so RLS and column grants apply inside it.
--   * An unlisted, unknown or malformed product slug returns null, exactly like a missing one,
--     so the response never reveals that a hidden product exists.
--   * Stock counts stay private: variants expose `availability`, `low_stock_count` and
--     `purchasable_max` (stock only below the per-order limit) only.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Delivery zones: fee, free-delivery threshold and delivery time for a group of cities.
-- -----------------------------------------------------------------------------
create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z][a-z0-9_]{1,31}$'),
  -- Charged once per checkout (owner decision, plan J).
  fee_minor bigint not null check (fee_minor between 0 and 10000000),
  free_over_minor bigint check (free_over_minor is null or free_over_minor > 0),
  currency char(3) not null default 'PKR' check (currency = 'PKR'),
  -- Business days from the order date; same-day delivery is not offered.
  min_days smallint not null check (min_days between 1 and 30),
  max_days smallint not null check (max_days between 1 and 60),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_zones_days_in_order check (min_days <= max_days)
);

-- -----------------------------------------------------------------------------
-- Cities a buyer can choose for delivery, each in one zone.
-- -----------------------------------------------------------------------------
create table public.cities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 2 and 60),
  province text not null check (province = btrim(province) and char_length(province) between 2 and 60),
  zone_id uuid not null references public.delivery_zones (id) on delete restrict,
  cod_available boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, province)
);

create index cities_zone_idx on public.cities (zone_id);

create trigger delivery_zones_set_updated_at before update on public.delivery_zones
  for each row execute function private.set_updated_at();
create trigger cities_set_updated_at before update on public.cities
  for each row execute function private.set_updated_at();

alter table public.delivery_zones enable row level security;
alter table public.cities enable row level security;

revoke all on table public.delivery_zones, public.cities from anon, authenticated;

grant select (id, key, fee_minor, free_over_minor, currency, min_days, max_days)
  on table public.delivery_zones to anon, authenticated;
grant select (id, name, province, zone_id, cod_available)
  on table public.cities to anon, authenticated;

create policy "delivery_zones: anyone can read active zones"
  on public.delivery_zones for select to anon, authenticated
  using (is_active);

-- The zone subquery runs under the zones policy, so a city in an inactive zone is hidden too.
create policy "cities: anyone can read active cities in active zones"
  on public.cities for select to anon, authenticated
  using (is_active and exists (select 1 from public.delivery_zones z where z.id = zone_id));

-- -----------------------------------------------------------------------------
-- Stores: where each store ships from. Set by trusted code (vendor onboarding, later).
-- -----------------------------------------------------------------------------
alter table public.stores
  add column city_id uuid references public.cities (id) on delete restrict;

create index stores_city_idx on public.stores (city_id);

-- No insert/update grant: a vendor cannot change the city buyers see until onboarding verifies it.
grant select (city_id) on table public.stores to anon, authenticated;

-- -----------------------------------------------------------------------------
-- get_product: everything the product page shows, for a listed product only.
-- -----------------------------------------------------------------------------
create function public.get_product(p_slug text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  p public.products;
begin
  if p_slug is null or char_length(p_slug) not between 3 and 140 then
    return null;
  end if;

  -- RLS already limits this to listed rows; the explicit predicate keeps the rule visible here.
  select * into p from public.products where slug = p_slug and is_listed;
  if not found then
    return null;
  end if;

  return pg_catalog.jsonb_build_object(
    'id', p.id,
    'slug', p.slug,
    'title', p.title,
    'description', p.description,
    'currency', p.currency,
    'brand', (
      select pg_catalog.jsonb_build_object('slug', b.slug, 'name', b.name)
      from public.brands b
      where b.id = p.brand_id
    ),
    -- Root first, leaf last.
    'path', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('id', c.id, 'slug', c.slug, 'name', c.name)
        order by c.depth
      )
      from public.categories c
      where c.id = any (p.category_path)
    ), '[]'::jsonb),
    'store', (
      select pg_catalog.jsonb_build_object(
        'id', s.id,
        'name', s.store_name,
        'slug', s.slug,
        'city', (
          select pg_catalog.jsonb_build_object('id', ci.id, 'name', ci.name, 'province', ci.province)
          from public.cities ci
          where ci.id = s.city_id
        )
      )
      from public.stores s
      where s.id = p.store_id
    ),
    'images', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'storage_key', i.storage_key,
          'width', i.width,
          'height', i.height,
          'alt_text', i.alt_text,
          'placeholder_color', i.placeholder_color,
          'variant_id', i.variant_id
        )
        order by i.position
      )
      from public.product_images i
      where i.product_id = p.id
        and (i.variant_id is null or exists (
          select 1 from public.product_variants v where v.id = i.variant_id and v.is_active
        ))
    ), '[]'::jsonb),
    'option_names', pg_catalog.to_jsonb(p.option_names),
    'variants', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'id', v.id,
          'option_values', pg_catalog.to_jsonb(v.option_values),
          'price_minor', v.price_minor,
          'compare_at_minor', v.compare_at_minor,
          'currency', v.currency,
          'availability', v.availability,
          'low_stock_count', v.low_stock_count,
          'max_per_order', v.max_per_order,
          'position', v.position
        )
        order by v.position, v.id
      )
      from public.product_variants v
      where v.product_id = p.id and v.is_active
    ), '[]'::jsonb),
    -- One entry per attribute (several values aggregated), grouped; ordered by the category
    -- template so the first entries are the category's key specs.
    'specs', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('group_key', g.group_key, 'attributes', g.attributes)
        order by g.first_position, g.group_key
      )
      from (
        select
          a.group_key,
          min(a.template_position) as first_position,
          pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'key', a.key,
              'label', a.label,
              'unit', a.unit,
              'data_type', a.data_type,
              'values', pg_catalog.to_jsonb(a.spec_values),
              'position', a.template_position
            )
            order by a.template_position, a.label
          ) as attributes
        from (
          select
            sa.key, sa.label, sa.unit, sa.data_type, sa.group_key,
            coalesce((
              select min(csa.position)
              from public.category_spec_attributes csa
              where csa.attribute_id = sa.id and csa.category_id = any (p.category_path)
            ), 32767) as template_position,
            pg_catalog.array_agg(
              coalesce(ps.value_text, ps.value_number::text, ps.value_bool::text)
              order by ps.value_number nulls last, ps.value_text, ps.position
            ) as spec_values
          from public.product_specs ps
          join public.spec_attributes sa on sa.id = ps.attribute_id
          where ps.product_id = p.id
          group by sa.id
        ) a
        group by a.group_key
      ) g
    ), '[]'::jsonb),
    'rating_avg', p.rating_avg,
    'rating_count', p.rating_count,
    'sold_count', p.sold_count,
    'condition', p.condition,
    'condition_grade', p.condition_grade,
    'warranty_type', p.warranty_type,
    'warranty_months', p.warranty_months,
    'pta_status', p.pta_status,
    'similar', coalesce((
      select pg_catalog.jsonb_agg(private.product_card(x) order by x.in_stock desc, x.sold_count desc, x.id desc)
      from (
        select *
        from public.products o
        where o.is_listed and o.category_id = p.category_id and o.id <> p.id
        order by o.in_stock desc, o.sold_count desc, o.id desc
        limit 10
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- product_cards: current cards for a short list of ids (recently viewed), in the given order.
-- Unlisted or unknown ids are dropped, so a device-held list never shows a hidden product.
-- -----------------------------------------------------------------------------
create function public.product_cards(p_ids uuid[])
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_ids is null then
    return '[]'::jsonb;
  end if;
  if cardinality(p_ids) > 50 then
    raise exception 'too many products' using errcode = '22023';
  end if;

  return coalesce((
    select pg_catalog.jsonb_agg(private.product_card(p) order by u.ord)
    from (
      select w.id, min(w.ord) as ord
      from pg_catalog.unnest(p_ids) with ordinality w(id, ord)
      group by w.id
    ) u
    join public.products p on p.id = u.id and p.is_listed
  ), '[]'::jsonb);
end;
$$;

-- -----------------------------------------------------------------------------
-- delivery_estimate: arrival window, fee and COD for a city, computed on the server so the
-- product page and checkout always agree.
--
-- Business-day rule: dates count from today in Asia/Karachi. Monday to Saturday are business
-- days; Sundays are skipped. The earliest date is `min_days` business days after today, the
-- latest `max_days` business days after today. Public holidays are not modelled yet.
-- -----------------------------------------------------------------------------
create function public.delivery_estimate(p_city_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_city record;
  v_today date := (pg_catalog.now() at time zone 'Asia/Karachi')::date;
  v_day date;
  v_counted integer := 0;
  v_min_date date;
  v_max_date date;
begin
  if p_city_id is null then
    return null;
  end if;

  select c.id, c.name, c.province, c.cod_available,
    z.fee_minor, z.free_over_minor, z.currency, z.min_days, z.max_days
  into v_city
  from public.cities c
  join public.delivery_zones z on z.id = c.zone_id
  where c.id = p_city_id;
  if not found then
    return null;
  end if;

  v_day := v_today;
  while v_counted < v_city.max_days loop
    v_day := v_day + 1;
    if extract(isodow from v_day) <> 7 then
      v_counted := v_counted + 1;
      if v_counted = v_city.min_days then
        v_min_date := v_day;
      end if;
    end if;
  end loop;
  v_max_date := v_day;

  return pg_catalog.jsonb_build_object(
    'city', pg_catalog.jsonb_build_object('id', v_city.id, 'name', v_city.name, 'province', v_city.province),
    'min_date', pg_catalog.to_char(v_min_date, 'YYYY-MM-DD'),
    'max_date', pg_catalog.to_char(v_max_date, 'YYYY-MM-DD'),
    'fee_minor', v_city.fee_minor,
    'free_over_minor', v_city.free_over_minor,
    'currency', v_city.currency,
    'cod_available', v_city.cod_available
  );
end;
$$;

revoke all on function
  public.get_product(text),
  public.product_cards(uuid[]),
  public.delivery_estimate(uuid)
from public;
grant execute on function
  public.get_product(text),
  public.product_cards(uuid[]),
  public.delivery_estimate(uuid)
to anon, authenticated;
