-- =============================================================================
-- Electra Marketplace: cart
--
-- A signed-in buyer's cart is server rows; a guest's cart lives on the device and is priced by
-- `quote_cart` (plan B, ADR-037). Every price, total, limit and delivery fee is computed here:
--   * Clients write only a variant and a quantity. Owner, added price and timestamps are set by
--     defaults and a trigger; quantity is capped at the variant's `max_per_order`.
--   * At most 50 lines per buyer (per-buyer lock); only active variants of listed products.
--   * One pricing function (`private.price_cart`) prices both carts, so they can never disagree.
--     It is not a definer function and states visibility (active variant, listed product) itself
--     instead of relying on RLS, so it prices the same under any caller's rights. It returns
--     availability bands only, never stock counts.
--   * Every cart function returns the freshly priced cart, so the app never computes totals.
-- =============================================================================

create table public.cart_items (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity smallint not null check (quantity between 1 and 10),
  -- Set by trigger. The default fails the check on purpose: without the trigger the insert fails.
  added_price_minor bigint not null default 0 check (added_price_minor > 0),
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, variant_id)
);

comment on column public.cart_items.added_price_minor is
  'Variant price when first added, set by trigger; powers "price changed since you added it".';

create index cart_items_user_added_idx on public.cart_items (user_id, added_at, variant_id);
create index cart_items_variant_idx on public.cart_items (variant_id);

create function private.cart_items_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_price bigint;
  v_max smallint;
begin
  -- One buyer's cart writes are serialised, so the line count cannot be raced past the limit.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cart:' || new.user_id::text, 0));

  select v.price_minor, v.max_per_order into v_price, v_max
  from public.product_variants v
  join public.products p on p.id = v.product_id
  where v.id = new.variant_id and v.is_active and p.is_listed;
  if v_price is null then
    raise exception 'product is not available' using errcode = 'EL008';
  end if;

  if tg_op = 'INSERT' then
    -- An existing line is about to be updated through ON CONFLICT: it does not add a line.
    if not exists (
      select 1 from public.cart_items c where c.user_id = new.user_id and c.variant_id = new.variant_id
    ) and (select count(*) from public.cart_items c where c.user_id = new.user_id) >= 50 then
      raise exception 'cart is full' using errcode = 'EL009';
    end if;
    new.added_price_minor := v_price;
    new.added_at := pg_catalog.now();
  else
    new.user_id := old.user_id;
    new.variant_id := old.variant_id;
    new.added_price_minor := old.added_price_minor;
    new.added_at := old.added_at;
  end if;

  new.quantity := least(new.quantity, v_max);
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger cart_items_before_write
  before insert or update on public.cart_items
  for each row execute function private.cart_items_before_write();

-- Removals take the same lock, so no cart change of any kind interleaves with place_order.
create function private.cart_items_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cart:' || old.user_id::text, 0));
  return old;
end;
$$;

create trigger cart_items_before_delete
  before delete on public.cart_items
  for each row execute function private.cart_items_before_delete();

revoke all on function
  private.cart_items_before_write(),
  private.cart_items_before_delete()
from public, anon, authenticated;

alter table public.cart_items enable row level security;

revoke all on table public.cart_items from anon, authenticated;

grant select (user_id, variant_id, quantity, added_price_minor, added_at, updated_at)
  on table public.cart_items to authenticated;
grant insert (variant_id, quantity) on table public.cart_items to authenticated;
grant update (quantity) on table public.cart_items to authenticated;
grant delete on table public.cart_items to authenticated;

create policy "cart_items: owner can read"
  on public.cart_items for select to authenticated
  using ((select auth.uid()) = user_id);

-- Customers only (vendors do not buy in this phase); the variants policy limits the subquery to
-- active variants of listed products.
create policy "cart_items: customers can add available variants"
  on public.cart_items for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.account_type = 'customer'
    )
    and exists (select 1 from public.product_variants v where v.id = variant_id)
  );

create policy "cart_items: owner can change quantity"
  on public.cart_items for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "cart_items: owner can remove"
  on public.cart_items for delete to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- Pricing. Lines: [{ "variant_id": uuid, "quantity": 1..10, "added_price_minor"?: bigint }].
-- Line status:
--   ok               purchasable as asked
--   quantity_reduced more than may be bought (`purchasable_max`: the per-order limit, or the units
--                    left when fewer)
--   out_of_stock     no units left
--   unavailable      no longer sold (unknown, inactive or unlisted); details are not shown
-- Only ok and quantity_reduced lines count towards the subtotal (reduced at the allowed quantity).
-- The delivery fee follows the buyer's city zone and is charged once per checkout (plan J).
-- -----------------------------------------------------------------------------
create function private.price_cart(p_lines jsonb, p_city_id uuid)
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

-- Lines sent by a client: an array of at most 50 distinct variants, quantities 1–10.
create function private.validate_cart_lines(p_lines jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_clean jsonb;
begin
  if p_lines is null or pg_catalog.jsonb_typeof(p_lines) <> 'array' or pg_catalog.jsonb_array_length(p_lines) > 50 then
    raise exception 'invalid cart' using errcode = '22023';
  end if;
  begin
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'variant_id', (l ->> 'variant_id')::uuid,
      'quantity', (l ->> 'quantity')::integer
    ) order by t.ord), '[]'::jsonb)
    into v_clean
    from pg_catalog.jsonb_array_elements(p_lines) with ordinality t(l, ord);
  exception when others then
    raise exception 'invalid cart' using errcode = '22023';
  end;
  if exists (
    select 1 from pg_catalog.jsonb_array_elements(v_clean) l
    where (l ->> 'variant_id') is null
      or not coalesce((l ->> 'quantity')::integer between 1 and 10, false)
  ) or (
    select count(distinct l ->> 'variant_id') <> count(*) from pg_catalog.jsonb_array_elements(v_clean) l
  ) then
    raise exception 'invalid cart' using errcode = '22023';
  end if;
  return v_clean;
end;
$$;

revoke all on function private.price_cart(jsonb, uuid), private.validate_cart_lines(jsonb) from public;
grant execute on function private.price_cart(jsonb, uuid), private.validate_cart_lines(jsonb)
  to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Public cart functions
-- -----------------------------------------------------------------------------

-- A guest's device cart. Only variant and quantity are read from the client.
create function public.quote_cart(p_lines jsonb, p_city_id uuid default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.price_cart(private.validate_cart_lines(p_lines), p_city_id);
$$;

create function public.get_cart(p_city_id uuid default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.price_cart(coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'variant_id', c.variant_id,
      'quantity', c.quantity,
      'added_price_minor', c.added_price_minor
    ) order by c.added_at, c.variant_id)
    from public.cart_items c
    where c.user_id = (select auth.uid())
  ), '[]'::jsonb), p_city_id);
$$;

-- Adds `p_quantity` to the line (creating it), capped at the variant's limit.
create function public.cart_add(p_variant_id uuid, p_quantity integer default 1, p_city_id uuid default null)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  if p_variant_id is null or p_quantity is null or p_quantity not between 1 and 10 then
    raise exception 'invalid quantity' using errcode = '22023';
  end if;
  insert into public.cart_items (variant_id, quantity)
  values (p_variant_id, p_quantity)
  on conflict (user_id, variant_id)
  do update set quantity = least(public.cart_items.quantity + excluded.quantity, 10);
  return public.get_cart(p_city_id);
end;
$$;

-- Sets a line's quantity; 0 removes it. Changing a line that is not in the cart does nothing.
create function public.cart_set_quantity(p_variant_id uuid, p_quantity integer, p_city_id uuid default null)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
begin
  if p_variant_id is null or p_quantity is null or p_quantity not between 0 and 10 then
    raise exception 'invalid quantity' using errcode = '22023';
  end if;
  if p_quantity = 0 then
    delete from public.cart_items where variant_id = p_variant_id and user_id = (select auth.uid());
  else
    update public.cart_items set quantity = p_quantity
    where variant_id = p_variant_id and user_id = (select auth.uid());
  end if;
  return public.get_cart(p_city_id);
end;
$$;

-- Moves a guest's device cart into the account at sign-in. Each line becomes the larger of the
-- two quantities (not the sum), so repeating a merge after a lost response changes nothing.
-- Lines that can no longer be bought, or that do not fit (50 lines), are skipped.
create function public.merge_cart(p_lines jsonb, p_city_id uuid default null)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_line jsonb;
begin
  for v_line in select l from pg_catalog.jsonb_array_elements(private.validate_cart_lines(p_lines)) l
  loop
    begin
      insert into public.cart_items (variant_id, quantity)
      values ((v_line ->> 'variant_id')::uuid, (v_line ->> 'quantity')::integer)
      on conflict (user_id, variant_id)
      do update set quantity = greatest(public.cart_items.quantity, excluded.quantity);
    exception when sqlstate 'EL008' or sqlstate 'EL009' then
      null;
    end;
  end loop;
  return public.get_cart(p_city_id);
end;
$$;

revoke all on function
  public.quote_cart(jsonb, uuid),
  public.get_cart(uuid),
  public.cart_add(uuid, integer, uuid),
  public.cart_set_quantity(uuid, integer, uuid),
  public.merge_cart(jsonb, uuid)
from public, anon;
grant execute on function public.quote_cart(jsonb, uuid) to anon, authenticated;
grant execute on function
  public.get_cart(uuid),
  public.cart_add(uuid, integer, uuid),
  public.cart_set_quantity(uuid, integer, uuid),
  public.merge_cart(jsonb, uuid)
to authenticated;
