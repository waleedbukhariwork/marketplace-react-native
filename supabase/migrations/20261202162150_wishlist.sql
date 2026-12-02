-- =============================================================================
-- Electra Marketplace: wishlist
--
-- A buyer's saved products, private to them (plan B; ADR-036).
--   * Rows belong to the signed-in customer: `user_id` defaults to auth.uid(), is not
--     client-writable, and every policy compares it with (select auth.uid()).
--   * Only listed products can be saved; the price at save time is set by the server (for
--     "price dropped since you saved it"), never by the client.
--   * At most 200 items per buyer, enforced under a per-buyer lock so concurrent saves cannot
--     pass the limit.
--   * Saving an item that is already saved changes nothing and is not an error.
-- =============================================================================

create table public.wishlist_items (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- A product is never hard-deleted once listed (soft delete); cascade keeps cleanup possible.
  product_id uuid not null references public.products (id) on delete cascade,
  -- Set by the insert trigger. The default fails the check on purpose: without the trigger the
  -- insert fails instead of storing a made-up price.
  saved_price_minor bigint not null default 0 check (saved_price_minor > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

comment on column public.wishlist_items.saved_price_minor is
  'Product price when saved, set by trigger; compared with the current price to show drops.';

-- Serves the RLS predicate and the newest-first keyset of list_wishlist.
create index wishlist_items_user_created_idx
  on public.wishlist_items (user_id, created_at desc, product_id desc);
create index wishlist_items_product_idx on public.wishlist_items (product_id);

create function private.wishlist_items_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_price bigint;
begin
  -- One buyer's saves are serialised, so the count below cannot be raced past the limit.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('wishlist:' || new.user_id::text, 0));

  if exists (
    select 1 from public.wishlist_items w where w.user_id = new.user_id and w.product_id = new.product_id
  ) then
    -- Already saved: skip the row, so repeating a save is harmless.
    return null;
  end if;

  if (select count(*) from public.wishlist_items w where w.user_id = new.user_id) >= 200 then
    raise exception 'wishlist is full' using errcode = 'EL007';
  end if;

  select p.price_minor into v_price
  from public.products p
  where p.id = new.product_id and p.is_listed;
  if v_price is null then
    raise exception 'product is not available' using errcode = 'EL008';
  end if;

  new.saved_price_minor := v_price;
  new.created_at := pg_catalog.now();
  return new;
end;
$$;

create trigger wishlist_items_before_insert
  before insert on public.wishlist_items
  for each row execute function private.wishlist_items_before_insert();

revoke all on function private.wishlist_items_before_insert() from public, anon, authenticated;

alter table public.wishlist_items enable row level security;

revoke all on table public.wishlist_items from anon, authenticated;

-- `user_id` is readable so queries can name it (RLS already limits rows to the caller's own).
grant select (user_id, product_id, saved_price_minor, created_at) on table public.wishlist_items to authenticated;
-- Only the product: owner, price and timestamp are set by defaults and the trigger.
grant insert (product_id) on table public.wishlist_items to authenticated;
grant delete on table public.wishlist_items to authenticated;

create policy "wishlist_items: owner can read"
  on public.wishlist_items for select to authenticated
  using ((select auth.uid()) = user_id);

-- Customers only (vendors keep the vendor area in this phase), and only products they can see,
-- which the products policy limits to listed ones.
create policy "wishlist_items: customers can save listed products"
  on public.wishlist_items for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.account_type = 'customer'
    )
    and exists (select 1 from public.products p where p.id = product_id)
  );

create policy "wishlist_items: owner can remove"
  on public.wishlist_items for delete to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- list_wishlist: the caller's saved products, newest first (ADR-030 contract). A product that is
-- no longer listed comes back with `product: null`, so the buyer can still see and remove it.
-- -----------------------------------------------------------------------------
create function public.list_wishlist(p_cursor text default null, p_limit integer default 20)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_cursor jsonb;
  v_key_time timestamptz;
  v_key_id uuid;
  v_items jsonb := '[]'::jsonb;
  v_count integer := 0;
  v_has_more boolean := false;
  v_last record;
  r record;
begin
  v_cursor := private.decode_page_cursor(p_cursor, 'wishlist');
  if v_cursor is not null then
    begin
      v_key_time := (v_cursor ->> 'k')::timestamptz;
      v_key_id := (v_cursor ->> 'id')::uuid;
    exception when others then
      raise exception 'invalid page cursor' using errcode = 'EL100';
    end;
  end if;

  for r in
    select w.product_id, w.created_at, w.saved_price_minor
    from public.wishlist_items w
    where w.user_id = (select auth.uid())
      and (v_cursor is null or (w.created_at, w.product_id) < (v_key_time, v_key_id))
    order by w.created_at desc, w.product_id desc
    limit v_limit + 1
  loop
    v_count := v_count + 1;
    if v_count > v_limit then
      v_has_more := true;
      exit;
    end if;
    v_items := v_items || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'product_id', r.product_id,
      'saved_at', r.created_at,
      'saved_price_minor', r.saved_price_minor,
      'product', (select private.product_card(p) from public.products p where p.id = r.product_id)
    ));
    v_last := r;
  end loop;

  return pg_catalog.jsonb_build_object(
    'items', v_items,
    'next_cursor', case when v_has_more
      then private.encode_page_cursor('wishlist', v_last.created_at::text, v_last.product_id)
    end
  );
end;
$$;

revoke all on function public.list_wishlist(text, integer) from public, anon;
grant execute on function public.list_wishlist(text, integer) to authenticated;
