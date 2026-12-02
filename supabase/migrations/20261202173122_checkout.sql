-- =============================================================================
-- Electra Marketplace: checkout and order placement
--
-- One checkout per "Place order" tap, one order per store under it (plan B, ADR-038).
--   * Buyers read their own checkouts, orders, items and status events. No client role can
--     insert, update or delete any of them: `place_order` is the only way in (ADR-029 pattern).
--   * `checkout_quote` is what the buyer sees; `place_order` locks the cart's variants, checks
--     every line, recomputes the same quote and places it only if its total equals the total
--     the buyer confirmed. Nothing is written when any check fails.
--   * Idempotent: one key per checkout attempt. Repeating the same request returns the checkout
--     it placed (with its orders' current status); the same key with another address or total
--     is refused (EL012).
--   * Order history is immutable: items, events and checkouts are never changed or deleted;
--     orders are never deleted and only their status changes. Items and the address are
--     snapshots, never joined at read time.
--   * Cash on delivery only, with per-account limits defined once, in `checkout_quote`.
-- =============================================================================

create type public.order_status as enum (
  'placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered',
  'cancelled', 'delivery_failed', 'returned'
);

create type public.order_actor as enum ('system', 'buyer', 'seller', 'admin');

-- -----------------------------------------------------------------------------
-- price_cart: visibility made explicit. It relied on RLS to hide unlisted products; it now
-- states it, so trusted code (place_order, running with definer rights) prices identically.
-- -----------------------------------------------------------------------------
create or replace function private.price_cart(p_lines jsonb, p_city_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_lines jsonb;
  v_subtotal bigint;
  v_items integer;
  v_estimate jsonb;
  v_delivery jsonb;
  v_fee bigint;
begin
  with input as (
    select
      (l ->> 'variant_id')::uuid as variant_id,
      (l ->> 'quantity')::integer as quantity,
      (l ->> 'added_price_minor')::bigint as added_price_minor,
      t.ord
    from pg_catalog.jsonb_array_elements(p_lines) with ordinality t(l, ord)
  ),
  priced as (
    select
      i.*,
      v.id is not null as visible,
      v.price_minor,
      v.compare_at_minor,
      v.availability,
      v.option_values,
      v.purchasable_max as max_quantity,
      p as product,
      s.id as store_id,
      s.store_name
    from input i
    left join (
      public.product_variants v
      join public.products p on p.id = v.product_id and p.is_listed
    ) on v.id = i.variant_id and v.is_active
    left join public.stores s on s.id = p.store_id
  ),
  judged as (
    select
      pr.*,
      case
        when not pr.visible then 'unavailable'
        when pr.availability = 'out_of_stock' then 'out_of_stock'
        when pr.quantity > pr.max_quantity then 'quantity_reduced'
        else 'ok'
      end as status
    from priced pr
  ),
  totals as (
    select
      j.*,
      case j.status
        when 'ok' then j.quantity
        when 'quantity_reduced' then j.max_quantity
        else 0
      end as purchasable
    from judged j
  )
  select
    coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'variant_id', t.variant_id,
      'quantity', t.quantity,
      'purchasable_quantity', t.purchasable,
      'max_quantity', t.max_quantity,
      'status', t.status,
      'unit_price_minor', t.price_minor,
      'compare_at_minor', t.compare_at_minor,
      'added_price_minor', t.added_price_minor,
      'line_total_minor', case when t.purchasable > 0 then t.price_minor * t.purchasable else 0 end,
      'option_names', case when t.visible then pg_catalog.to_jsonb((t.product).option_names) end,
      'option_values', case when t.visible then pg_catalog.to_jsonb(t.option_values) end,
      'product', case when t.visible then private.product_card(t.product) end,
      'store', case when t.visible then pg_catalog.jsonb_build_object('id', t.store_id, 'name', t.store_name) end
    ) order by t.ord), '[]'::jsonb),
    coalesce(sum(case when t.purchasable > 0 then t.price_minor * t.purchasable end), 0),
    coalesce(sum(t.purchasable), 0)
  into v_lines, v_subtotal, v_items
  from totals t;

  if p_city_id is not null and v_items > 0 then
    v_estimate := public.delivery_estimate(p_city_id);
    if v_estimate is not null then
      v_fee := case
        when (v_estimate ->> 'free_over_minor') is not null
          and v_subtotal >= (v_estimate ->> 'free_over_minor')::bigint then 0
        else (v_estimate ->> 'fee_minor')::bigint
      end;
      v_delivery := v_estimate || pg_catalog.jsonb_build_object('charged_fee_minor', v_fee);
    end if;
  end if;

  return pg_catalog.jsonb_build_object(
    'lines', v_lines,
    'item_count', v_items,
    'subtotal_minor', v_subtotal,
    'currency', 'PKR',
    'delivery', v_delivery,
    'total_minor', case when v_delivery is not null then v_subtotal + v_fee end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
create table public.checkouts (
  id uuid primary key default gen_random_uuid(),
  -- Restrict: order history outlives nothing silently; account deletion anonymises instead.
  user_id uuid not null references public.profiles (id) on delete restrict,
  idempotency_key uuid not null,
  -- The address the request named, to recognise a repeat. Not a reference: the buyer may delete
  -- the address later, and the snapshot below is what the order uses.
  address_id uuid not null,
  address_snapshot jsonb not null check (pg_catalog.jsonb_typeof(address_snapshot) = 'object'),
  subtotal_minor bigint not null check (subtotal_minor > 0),
  -- Charged once per checkout (plan J) and collected with the first package.
  delivery_fee_minor bigint not null check (delivery_fee_minor >= 0),
  total_minor bigint not null,
  currency char(3) not null default 'PKR' check (currency = 'PKR'),
  payment_method text not null default 'cod' check (payment_method = 'cod'),
  created_at timestamptz not null default now(),
  constraint checkouts_total_adds_up check (total_minor = subtotal_minor + delivery_fee_minor),
  constraint checkouts_idempotency_key_key unique (user_id, idempotency_key),
  -- Lets orders prove they belong to their checkout's buyer.
  constraint checkouts_id_user_key unique (id, user_id)
);

comment on column public.checkouts.address_snapshot is
  'Copy of the delivery address at placement (personal data). Later edits never change it.';

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  checkout_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete restrict,
  store_id uuid not null references public.stores (id) on delete restrict,
  -- Trimmed at placement; stores check the trimmed length (2–80), so every store name fits.
  store_name text not null check (store_name = btrim(store_name) and char_length(store_name) between 2 and 80),
  -- Random Crockford base32 (no I, L, O, U): never sequential, easy to read out on the phone.
  number text not null unique check (number ~ '^EL-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'),
  status public.order_status not null default 'placed',
  subtotal_minor bigint not null check (subtotal_minor > 0),
  delivery_fee_minor bigint not null check (delivery_fee_minor >= 0),
  cod_amount_minor bigint not null,
  currency char(3) not null default 'PKR' check (currency = 'PKR'),
  delivery_min_date date not null,
  delivery_max_date date not null,
  placed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_checkout_fkey foreign key (checkout_id, user_id)
    references public.checkouts (id, user_id) on delete restrict,
  constraint orders_one_per_store unique (checkout_id, store_id),
  constraint orders_cod_amount_adds_up check (cod_amount_minor = subtotal_minor + delivery_fee_minor),
  constraint orders_delivery_dates_in_order check (delivery_min_date <= delivery_max_date)
);

create index orders_user_placed_idx on public.orders (user_id, placed_at desc, id desc);
create index orders_store_status_idx on public.orders (store_id, status);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  product_id uuid not null references public.products (id) on delete restrict,
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  -- Snapshots: what the buyer ordered, whatever happens to the listing later.
  title text not null check (char_length(title) between 1 and 200),
  brand text check (brand is null or char_length(brand) between 1 and 80),
  option_names text[] not null default '{}' check (cardinality(option_names) <= 3),
  option_values text[] not null default '{}',
  image_key text check (image_key is null or (image_key ~ '^[a-z0-9][a-z0-9/_-]{2,200}$' and image_key !~ '//')),
  warranty_type public.warranty_type not null,
  warranty_months smallint not null check (warranty_months between 0 and 60),
  unit_price_minor bigint not null check (unit_price_minor > 0),
  quantity smallint not null check (quantity between 1 and 10),
  line_total_minor bigint not null,
  currency char(3) not null default 'PKR' check (currency = 'PKR'),
  constraint order_items_line_total_adds_up check (line_total_minor = unit_price_minor * quantity),
  constraint order_items_options_match check (cardinality(option_values) = cardinality(option_names)),
  constraint order_items_one_per_variant unique (order_id, variant_id)
);

create index order_items_variant_idx on public.order_items (variant_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_status_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  status public.order_status not null,
  actor public.order_actor not null,
  reason_key text check (reason_key is null or reason_key ~ '^[a-z][a-z0-9_]{1,40}$'),
  created_at timestamptz not null default now()
);

create index order_status_events_order_idx on public.order_status_events (order_id, created_at);

-- Guards trusted code too: clients have no write grants at all.
create function private.reject_order_history_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% rows cannot be changed or deleted', tg_table_name using errcode = '42501';
end;
$$;

create trigger checkouts_immutable before update or delete on public.checkouts
  for each row execute function private.reject_order_history_change();
create trigger order_items_immutable before update or delete on public.order_items
  for each row execute function private.reject_order_history_change();
create trigger order_status_events_immutable before update or delete on public.order_status_events
  for each row execute function private.reject_order_history_change();
-- Orders change status (M8: allow-listed transitions) but are never deleted.
create trigger orders_never_deleted before delete on public.orders
  for each row execute function private.reject_order_history_change();

create function private.reject_order_snapshot_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_catalog.to_jsonb(new) - 'status' - 'updated_at'
    <> pg_catalog.to_jsonb(old) - 'status' - 'updated_at'
  then
    raise exception 'only the status of an order can change' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger orders_only_status_changes before update on public.orders
  for each row execute function private.reject_order_snapshot_change();

-- -----------------------------------------------------------------------------
-- Privileges and Row Level Security: owner reads, nobody writes.
-- -----------------------------------------------------------------------------
alter table public.checkouts enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_events enable row level security;

revoke all on table public.checkouts, public.orders, public.order_items, public.order_status_events
  from anon, authenticated;

grant select (
  id, user_id, idempotency_key, address_id, address_snapshot, subtotal_minor, delivery_fee_minor, total_minor,
  currency, payment_method, created_at
) on table public.checkouts to authenticated;
grant select (
  id, checkout_id, user_id, store_id, store_name, number, status, subtotal_minor,
  delivery_fee_minor, cod_amount_minor, currency, delivery_min_date, delivery_max_date, placed_at,
  updated_at
) on table public.orders to authenticated;
grant select (
  id, order_id, product_id, variant_id, title, brand, option_names, option_values, image_key,
  warranty_type, warranty_months, unit_price_minor, quantity, line_total_minor, currency
) on table public.order_items to authenticated;
grant select (id, order_id, status, actor, reason_key, created_at)
  on table public.order_status_events to authenticated;

create policy "checkouts: owner can read"
  on public.checkouts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "orders: buyer can read own orders"
  on public.orders for select to authenticated
  using ((select auth.uid()) = user_id);

-- The orders subquery runs under the orders policy, so it sees the caller's orders only.
create policy "order_items: buyer can read items of own orders"
  on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));

create policy "order_status_events: buyer can read events of own orders"
  on public.order_status_events for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));

-- -----------------------------------------------------------------------------
-- checkout_quote: everything the checkout screen shows, for one of the caller's addresses.
-- Returns null for an address that is not the caller's or whose city is no longer served.
--
-- `blocker` explains why the order cannot be placed (null when it can):
--   empty_cart                the cart has no lines
--   lines_need_attention      a line is out of stock, over its limit or no longer sold: the
--                             buyer updates the cart first (owner decision, M7)
--   address_not_deliverable   no delivery estimate for the city
--   cod_unavailable           cash on delivery is not offered in the city (the only method)
--   cod_open_limit            too many checkouts still open
--   cod_total_limit           the total is above the cash-on-delivery limit
--
-- Packages: one per store, in store id order. The delivery fee is charged once per checkout and
-- collected with the first package (decision M7, open for owner review).
--
-- Runs with the caller's rights (RLS hides unserved cities). `place_order` also calls it with
-- definer rights, after checking the city itself; every other predicate here is explicit.
-- -----------------------------------------------------------------------------
create function public.checkout_quote(p_address_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  -- Cash-on-delivery limits (plan J): defined here only; the app mirrors them for display.
  c_max_open_checkouts constant integer := 3;
  c_max_cod_total_minor constant bigint := 50000000;
  v_uid uuid := auth.uid();
  v_address record;
  v_cart jsonb;
  v_delivery jsonb;
  v_fee bigint;
  v_packages jsonb;
  v_open integer;
  v_blocker text;
begin
  if v_uid is null or p_address_id is null then
    return null;
  end if;

  select
    a.id, a.label, a.recipient_name, a.phone_e164, a.area, a.street, a.landmark, a.postal_code,
    a.country_code, a.is_default, c.id as city_id, c.name as city_name, c.province,
    c.cod_available
  into v_address
  from public.addresses a
  join public.cities c on c.id = a.city_id
  where a.id = p_address_id and a.user_id = v_uid;
  if not found then
    return null;
  end if;

  v_cart := private.price_cart(coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'variant_id', ci.variant_id,
      'quantity', ci.quantity,
      'added_price_minor', ci.added_price_minor
    ) order by ci.added_at, ci.variant_id)
    from public.cart_items ci
    where ci.user_id = v_uid
  ), '[]'::jsonb), v_address.city_id);
  v_delivery := v_cart -> 'delivery';
  v_fee := coalesce((v_delivery ->> 'charged_fee_minor')::bigint, 0);

  with lines as (
    select l, (l -> 'store' ->> 'id')::uuid as store_id
    from pg_catalog.jsonb_array_elements(v_cart -> 'lines') l
    where (l ->> 'purchasable_quantity')::integer > 0
  ),
  grouped as (
    select
      ln.store_id,
      min(ln.l -> 'store' ->> 'name') as store_name,
      pg_catalog.jsonb_agg(ln.l -> 'variant_id' order by ln.l ->> 'variant_id') as variant_ids,
      sum((ln.l ->> 'purchasable_quantity')::integer) as item_count,
      sum((ln.l ->> 'line_total_minor')::bigint) as subtotal,
      pg_catalog.row_number() over (order by ln.store_id) as position
    from lines ln
    group by ln.store_id
  )
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'store', pg_catalog.jsonb_build_object('id', s.store_id, 'name', s.store_name),
    'variant_ids', s.variant_ids,
    'item_count', s.item_count,
    'subtotal_minor', s.subtotal,
    'delivery_fee_minor', case when s.position = 1 then v_fee else 0 end,
    'cod_amount_minor', s.subtotal + case when s.position = 1 then v_fee else 0 end,
    'min_date', v_delivery ->> 'min_date',
    'max_date', v_delivery ->> 'max_date'
  ) order by s.position), '[]'::jsonb)
  into v_packages
  from grouped s;

  select count(*) into v_open
  from public.checkouts ch
  where ch.user_id = v_uid
    and exists (
      select 1 from public.orders o
      where o.checkout_id = ch.id
        and o.status in ('placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery')
    );

  -- A cart of only sold-out lines needs the buyer's decision, not an "empty cart" message.
  v_blocker := case
    when pg_catalog.jsonb_array_length(v_cart -> 'lines') = 0 then 'empty_cart'
    when exists (
      select 1 from pg_catalog.jsonb_array_elements(v_cart -> 'lines') l where l ->> 'status' <> 'ok'
    ) then 'lines_need_attention'
    when v_delivery is null then 'address_not_deliverable'
    when not v_address.cod_available then 'cod_unavailable'
    when v_open >= c_max_open_checkouts then 'cod_open_limit'
    when (v_cart ->> 'total_minor')::bigint > c_max_cod_total_minor then 'cod_total_limit'
  end;

  return pg_catalog.jsonb_build_object(
    'address', pg_catalog.jsonb_build_object(
      'id', v_address.id,
      'label', v_address.label,
      'recipient_name', v_address.recipient_name,
      'phone_e164', v_address.phone_e164,
      'area', v_address.area,
      'street', v_address.street,
      'landmark', v_address.landmark,
      'postal_code', v_address.postal_code,
      'country_code', v_address.country_code,
      'city', pg_catalog.jsonb_build_object(
        'id', v_address.city_id, 'name', v_address.city_name, 'province', v_address.province
      )
    ),
    'cart', v_cart,
    'packages', v_packages,
    'payment', pg_catalog.jsonb_build_object(
      'method', 'cod',
      'cod_available', v_address.cod_available,
      'open_cod_checkouts', v_open,
      'max_open_cod_checkouts', c_max_open_checkouts,
      'max_cod_total_minor', c_max_cod_total_minor
    ),
    'can_place', v_blocker is null,
    'blocker', v_blocker
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- get_checkout: a placed checkout with its orders and items, for its buyer only (null
-- otherwise). Reads snapshots only.
-- -----------------------------------------------------------------------------
create function public.get_checkout(p_checkout_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id', ch.id,
    'placed_at', ch.created_at,
    'address', ch.address_snapshot,
    'subtotal_minor', ch.subtotal_minor,
    'delivery_fee_minor', ch.delivery_fee_minor,
    'total_minor', ch.total_minor,
    'currency', ch.currency,
    'payment_method', ch.payment_method,
    'orders', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', o.id,
        'number', o.number,
        'status', o.status,
        'store', pg_catalog.jsonb_build_object('id', o.store_id, 'name', o.store_name),
        'subtotal_minor', o.subtotal_minor,
        'delivery_fee_minor', o.delivery_fee_minor,
        'cod_amount_minor', o.cod_amount_minor,
        'min_date', pg_catalog.to_char(o.delivery_min_date, 'YYYY-MM-DD'),
        'max_date', pg_catalog.to_char(o.delivery_max_date, 'YYYY-MM-DD'),
        'items', coalesce((
          select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
            'id', i.id,
            'product_id', i.product_id,
            'variant_id', i.variant_id,
            'title', i.title,
            'brand', i.brand,
            'option_names', pg_catalog.to_jsonb(i.option_names),
            'option_values', pg_catalog.to_jsonb(i.option_values),
            'image_key', i.image_key,
            'warranty_type', i.warranty_type,
            'warranty_months', i.warranty_months,
            'unit_price_minor', i.unit_price_minor,
            'quantity', i.quantity,
            'line_total_minor', i.line_total_minor
          ) order by i.title, i.variant_id)
          from public.order_items i
          where i.order_id = o.id
        ), '[]'::jsonb)
      ) order by o.store_id)
      from public.orders o
      where o.checkout_id = ch.id
    ), '[]'::jsonb)
  )
  from public.checkouts ch
  where ch.id = p_checkout_id and ch.user_id = (select auth.uid());
$$;

-- -----------------------------------------------------------------------------
-- place_order (ADR-029: public invoker wrapper → private definer).
--
-- Errors (nothing is written when any is raised; DETAIL carries the cart line's variant id):
--   EL005 address not the caller's, city not served, or cash on delivery not offered there
--   EL011 the cart is empty
--   EL008 a line is no longer sold                        (detail: variant id)
--   EL002 a line is out of stock or short of units        (detail: variant id)
--   EL003 a line is over its per-order limit              (detail: variant id)
--   EL004 a cash-on-delivery limit                        (detail: cod_open_limit | cod_total_limit)
--   EL001 the total differs from the one the buyer confirmed
--   EL012 the key was already used with another address or total (checked first, under the lock)
-- -----------------------------------------------------------------------------
create function private.new_order_number()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'EL-' || pg_catalog.substr(s.code, 1, 4) || '-' || pg_catalog.substr(s.code, 5, 4)
  from (
    select pg_catalog.string_agg(
      pg_catalog.substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', pg_catalog.get_byte(b.bytes, i) % 32 + 1, 1),
      '' order by i
    ) as code
    from (select extensions.gen_random_bytes(8) as bytes) b,
      pg_catalog.generate_series(0, 7) i
  ) s;
$$;

create function private.place_order(
  p_idempotency_key uuid,
  p_address_id uuid,
  p_expected_total_minor bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_checkout_id uuid;
  v_previous record;
  v_variant_ids uuid[];
  v_line record;
  v_quote jsonb;
  v_blocker text;
  v_total bigint;
  v_package jsonb;
  v_order_id uuid;
  v_constraint text;
  v_updated integer;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_idempotency_key is null or p_address_id is null
    or p_expected_total_minor is null or p_expected_total_minor < 0 then
    raise exception 'invalid order request' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles pr where pr.id = v_uid and pr.account_type = 'customer'
  ) then
    raise exception 'only customers can place orders' using errcode = '42501';
  end if;

  -- The cart's lock: one placement per buyer at a time, and no cart change while it runs.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cart:' || v_uid::text, 0));

  -- A placed checkout's total is the total its request confirmed (EL001 otherwise).
  select ch.id, ch.address_id, ch.total_minor into v_previous
  from public.checkouts ch
  where ch.user_id = v_uid and ch.idempotency_key = p_idempotency_key;
  if found then
    if v_previous.address_id <> p_address_id or v_previous.total_minor <> p_expected_total_minor then
      raise exception 'this request key was already used for another order' using errcode = 'EL012';
    end if;
    return public.get_checkout(v_previous.id);
  end if;

  -- Definer rights bypass the cities policy, so served-ness is checked here.
  if not exists (
    select 1
    from public.addresses a
    join public.cities c on c.id = a.city_id
    join public.delivery_zones z on z.id = c.zone_id
    where a.id = p_address_id and a.user_id = v_uid and c.is_active and z.is_active
  ) then
    raise exception 'address is not deliverable' using errcode = 'EL005';
  end if;

  select pg_catalog.array_agg(ci.variant_id order by ci.variant_id) into v_variant_ids
  from public.cart_items ci
  where ci.user_id = v_uid;
  if v_variant_ids is null then
    raise exception 'cart is empty' using errcode = 'EL011';
  end if;

  -- Row locks in id order: placements that share variants queue instead of deadlocking.
  -- `no key update` still excludes other placements but not other buyers' cart inserts.
  perform 1 from public.product_variants v
  where v.id = any (v_variant_ids)
  order by v.id
  for no key update;

  -- Each stock update refreshes its product row; locking those in id order too means two
  -- placements never take the same products in opposite orders.
  perform 1 from public.products p
  where p.id in (select v.product_id from public.product_variants v where v.id = any (v_variant_ids))
  order by p.id
  for no key update;

  for v_line in
    select ci.variant_id, ci.quantity, v.is_active and p.is_listed as sold, v.stock_on_hand,
      v.max_per_order
    from public.cart_items ci
    join public.product_variants v on v.id = ci.variant_id
    join public.products p on p.id = v.product_id
    where ci.user_id = v_uid
    order by ci.variant_id
  loop
    if not v_line.sold then
      raise exception 'product is not available' using errcode = 'EL008', detail = v_line.variant_id::text;
    elsif v_line.stock_on_hand < v_line.quantity then
      raise exception 'not enough stock' using errcode = 'EL002', detail = v_line.variant_id::text;
    elsif v_line.quantity > v_line.max_per_order then
      raise exception 'over the per-order limit' using errcode = 'EL003', detail = v_line.variant_id::text;
    end if;
  end loop;

  -- The quote the buyer saw, recomputed under the locks.
  v_quote := public.checkout_quote(p_address_id);
  if v_quote is null then
    raise exception 'address is not deliverable' using errcode = 'EL005';
  end if;
  v_blocker := v_quote ->> 'blocker';
  if v_blocker in ('address_not_deliverable', 'cod_unavailable') then
    raise exception 'address is not deliverable' using errcode = 'EL005', detail = v_blocker;
  elsif v_blocker in ('cod_open_limit', 'cod_total_limit') then
    raise exception 'cash on delivery limit' using errcode = 'EL004', detail = v_blocker;
  elsif v_blocker = 'empty_cart' then
    raise exception 'cart is empty' using errcode = 'EL011';
  elsif v_blocker is not null then
    -- Every line passed the checks above; a mismatch here means stock moved under us.
    raise exception 'cart changed' using errcode = 'EL002';
  end if;

  v_total := (v_quote -> 'cart' ->> 'total_minor')::bigint;
  if v_total is distinct from p_expected_total_minor then
    raise exception 'total changed' using errcode = 'EL001';
  end if;

  insert into public.checkouts (
    user_id, idempotency_key, address_id, address_snapshot, subtotal_minor, delivery_fee_minor,
    total_minor
  )
  values (
    v_uid,
    p_idempotency_key,
    p_address_id,
    v_quote -> 'address',
    (v_quote -> 'cart' ->> 'subtotal_minor')::bigint,
    (v_quote -> 'cart' -> 'delivery' ->> 'charged_fee_minor')::bigint,
    v_total
  )
  on conflict (user_id, idempotency_key) do nothing
  returning id into v_checkout_id;
  if v_checkout_id is null then
    -- Unreachable under the lock above; kept so a repeat can never place a second order.
    select ch.id into v_checkout_id
    from public.checkouts ch
    where ch.user_id = v_uid and ch.idempotency_key = p_idempotency_key;
    return public.get_checkout(v_checkout_id);
  end if;

  for v_package in select pk from pg_catalog.jsonb_array_elements(v_quote -> 'packages') pk
  loop
    loop
      begin
        insert into public.orders (
          checkout_id, user_id, store_id, store_name, number, subtotal_minor, delivery_fee_minor,
          cod_amount_minor, delivery_min_date, delivery_max_date
        )
        values (
          v_checkout_id,
          v_uid,
          (v_package -> 'store' ->> 'id')::uuid,
          pg_catalog.btrim(v_package -> 'store' ->> 'name'),
          private.new_order_number(),
          (v_package ->> 'subtotal_minor')::bigint,
          (v_package ->> 'delivery_fee_minor')::bigint,
          (v_package ->> 'cod_amount_minor')::bigint,
          (v_package ->> 'min_date')::date,
          (v_package ->> 'max_date')::date
        )
        returning id into v_order_id;
        exit;
      exception when unique_violation then
        get stacked diagnostics v_constraint = constraint_name;
        if v_constraint is distinct from 'orders_number_key' then
          raise;
        end if;
      end;
    end loop;

    insert into public.order_items (
      order_id, product_id, variant_id, title, brand, option_names, option_values, image_key,
      warranty_type, warranty_months, unit_price_minor, quantity, line_total_minor
    )
    select
      v_order_id,
      (l -> 'product' ->> 'id')::uuid,
      (l ->> 'variant_id')::uuid,
      l -> 'product' ->> 'title',
      l -> 'product' ->> 'brand',
      array(select pg_catalog.jsonb_array_elements_text(coalesce(l -> 'option_names', '[]'::jsonb))),
      array(select pg_catalog.jsonb_array_elements_text(coalesce(l -> 'option_values', '[]'::jsonb))),
      l -> 'product' -> 'image' ->> 'storage_key',
      (l -> 'product' ->> 'warranty_type')::public.warranty_type,
      (l -> 'product' ->> 'warranty_months')::smallint,
      (l ->> 'unit_price_minor')::bigint,
      (l ->> 'purchasable_quantity')::smallint,
      (l ->> 'line_total_minor')::bigint
    from pg_catalog.jsonb_array_elements(v_quote -> 'cart' -> 'lines') l
    where l -> 'store' ->> 'id' = v_package -> 'store' ->> 'id'
      and (l ->> 'purchasable_quantity')::integer > 0;

    insert into public.order_status_events (order_id, status, actor)
    values (v_order_id, 'placed', 'system');
  end loop;

  -- Guarded decrement: a backstop behind the checks above, never the only defence.
  for v_line in
    select (l ->> 'variant_id')::uuid as variant_id, (l ->> 'purchasable_quantity')::integer as quantity
    from pg_catalog.jsonb_array_elements(v_quote -> 'cart' -> 'lines') l
    where (l ->> 'purchasable_quantity')::integer > 0
    order by 1
  loop
    update public.product_variants v
    set stock_on_hand = v.stock_on_hand - v_line.quantity
    where v.id = v_line.variant_id and v.stock_on_hand >= v_line.quantity;
    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      raise exception 'not enough stock' using errcode = 'EL002', detail = v_line.variant_id::text;
    end if;
  end loop;

  delete from public.cart_items ci
  where ci.user_id = v_uid
    and ci.variant_id in (
      select (l ->> 'variant_id')::uuid
      from pg_catalog.jsonb_array_elements(v_quote -> 'cart' -> 'lines') l
      where (l ->> 'purchasable_quantity')::integer > 0
    );

  return public.get_checkout(v_checkout_id);
end;
$$;

create function public.place_order(
  p_idempotency_key uuid,
  p_address_id uuid,
  p_expected_total_minor bigint
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.place_order(p_idempotency_key, p_address_id, p_expected_total_minor);
$$;

revoke all on function
  private.reject_order_history_change(),
  private.reject_order_snapshot_change(),
  private.new_order_number(),
  private.place_order(uuid, uuid, bigint)
from public, anon, authenticated;
grant execute on function private.place_order(uuid, uuid, bigint) to authenticated;

revoke all on function
  public.checkout_quote(uuid),
  public.get_checkout(uuid),
  public.place_order(uuid, uuid, bigint)
from public, anon;
grant execute on function
  public.checkout_quote(uuid),
  public.get_checkout(uuid),
  public.place_order(uuid, uuid, bigint)
to authenticated;
