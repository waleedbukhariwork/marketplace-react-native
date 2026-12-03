-- Page functions keep the last row's key in scalars: a never-assigned record has no fields to plan,
-- so an empty first page failed with 55000. Contract: docs/DATABASE.md → Wishlist, Order history.

create or replace function public.list_wishlist(p_cursor text default null, p_limit integer default 20)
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
  v_last_key text;
  v_last_id uuid;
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
      'product', (select private.product_card(p) from public.products p where p.id = r.product_id),
      -- Lets the list add to cart in one tap; with several variants the buyer chooses on the page.
      'single_variant_id', (
        select case when count(*) = 1 then min(v.id::text)::uuid end
        from public.product_variants v
        where v.product_id = r.product_id and v.is_active
      )
    ));
    v_last_key := r.created_at::text;
    v_last_id := r.product_id;
  end loop;

  return pg_catalog.jsonb_build_object(
    'items', v_items,
    'next_cursor', case when v_has_more
      then private.encode_page_cursor('wishlist', v_last_key, v_last_id)
    end
  );
end;
$$;

create or replace function public.list_orders(
  p_status_group text default null,
  p_cursor text default null,
  p_limit integer default 20
)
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
  v_last_key text;
  v_last_id uuid;
  r record;
begin
  if p_status_group is not null
    and p_status_group not in ('processing', 'on_the_way', 'delivered', 'cancelled') then
    raise exception 'unknown order status group' using errcode = '22023';
  end if;

  -- A cursor belongs to its filter: one from another filter is EL100.
  v_cursor := private.decode_page_cursor(p_cursor, 'orders:' || coalesce(p_status_group, 'all'));
  if v_cursor is not null then
    begin
      v_key_time := (v_cursor ->> 'k')::timestamptz;
      v_key_id := (v_cursor ->> 'id')::uuid;
    exception when others then
      raise exception 'invalid page cursor' using errcode = 'EL100';
    end;
  end if;

  for r in
    select
      o.id, o.number, o.status, o.store_id, o.store_name, o.placed_at, o.cod_amount_minor,
      o.currency, o.delivery_min_date, o.delivery_max_date
    from public.orders o
    where o.user_id = (select auth.uid())
      and (p_status_group is null or private.order_status_group(o.status) = p_status_group)
      and (v_cursor is null or (o.placed_at, o.id) < (v_key_time, v_key_id))
    order by o.placed_at desc, o.id desc
    limit v_limit + 1
  loop
    v_count := v_count + 1;
    if v_count > v_limit then
      v_has_more := true;
      exit;
    end if;
    v_items := v_items || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'id', r.id,
      'number', r.number,
      'status', r.status,
      'status_group', private.order_status_group(r.status),
      'store', pg_catalog.jsonb_build_object('id', r.store_id, 'name', r.store_name),
      'placed_on', pg_catalog.to_char(r.placed_at at time zone 'Asia/Karachi', 'YYYY-MM-DD'),
      'cod_amount_minor', r.cod_amount_minor,
      'currency', r.currency,
      'item_count', (select sum(i.quantity) from public.order_items i where i.order_id = r.id),
      'min_date', pg_catalog.to_char(r.delivery_min_date, 'YYYY-MM-DD'),
      'max_date', pg_catalog.to_char(r.delivery_max_date, 'YYYY-MM-DD'),
      -- The largest line is the one the buyer most likely recognises the order by.
      'first_item', (
        select pg_catalog.jsonb_build_object('title', i.title, 'image_key', i.image_key)
        from public.order_items i
        where i.order_id = r.id
        order by i.line_total_minor desc, i.id
        limit 1
      )
    ));
    v_last_key := r.placed_at::text;
    v_last_id := r.id;
  end loop;

  return pg_catalog.jsonb_build_object(
    'items', v_items,
    'next_cursor', case when v_has_more
      then private.encode_page_cursor(
        'orders:' || coalesce(p_status_group, 'all'), v_last_key, v_last_id
      )
    end
  );
end;
$$;
