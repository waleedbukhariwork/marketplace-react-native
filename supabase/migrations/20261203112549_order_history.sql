-- Read-only order history for buyers (ADR-041): invoker reads over the owner-read policies,
-- from snapshots only. Contract: docs/DATABASE.md → Order history.

-- The one mapping from status to the groups buyers filter by. Null for a status added later
-- without a group, so the app rejects it instead of filing it in the wrong group.
create function private.order_status_group(p_status public.order_status)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_status
    when 'placed' then 'processing'
    when 'confirmed' then 'processing'
    when 'packed' then 'processing'
    when 'shipped' then 'on_the_way'
    when 'out_for_delivery' then 'on_the_way'
    when 'delivered' then 'delivered'
    when 'cancelled' then 'cancelled'
    when 'delivery_failed' then 'cancelled'
    when 'returned' then 'cancelled'
  end;
$$;

-- Dates are calendar days in the business's time zone, like delivery estimates.
create function public.list_orders(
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
  v_last record;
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
    v_last := r;
  end loop;

  return pg_catalog.jsonb_build_object(
    'items', v_items,
    'next_cursor', case when v_has_more
      then private.encode_page_cursor(
        'orders:' || coalesce(p_status_group, 'all'), v_last.placed_at::text, v_last.id
      )
    end
  );
end;
$$;

-- Null for an unknown id or another buyer's order.
create function public.get_order(p_order_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id', o.id,
    'number', o.number,
    'status', o.status,
    'status_group', private.order_status_group(o.status),
    'store', pg_catalog.jsonb_build_object('id', o.store_id, 'name', o.store_name),
    'placed_on', pg_catalog.to_char(o.placed_at at time zone 'Asia/Karachi', 'YYYY-MM-DD'),
    'address', ch.address_snapshot,
    'subtotal_minor', o.subtotal_minor,
    'delivery_fee_minor', o.delivery_fee_minor,
    'cod_amount_minor', o.cod_amount_minor,
    'currency', o.currency,
    'payment_method', ch.payment_method,
    'min_date', pg_catalog.to_char(o.delivery_min_date, 'YYYY-MM-DD'),
    'max_date', pg_catalog.to_char(o.delivery_max_date, 'YYYY-MM-DD'),
    'items', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', i.id,
        'title', i.title,
        'brand', i.brand,
        'option_values', pg_catalog.to_jsonb(i.option_values),
        'image_key', i.image_key,
        'unit_price_minor', i.unit_price_minor,
        'quantity', i.quantity,
        'line_total_minor', i.line_total_minor
      ) order by i.title, i.variant_id)
      from public.order_items i
      where i.order_id = o.id
    ), '[]'::jsonb),
    'timeline', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'status', e.status,
        'on', pg_catalog.to_char(e.created_at at time zone 'Asia/Karachi', 'YYYY-MM-DD')
      ) order by e.created_at, e.id)
      from public.order_status_events e
      where e.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  join public.checkouts ch on ch.id = o.checkout_id
  where o.id = p_order_id and o.user_id = (select auth.uid());
$$;

create function public.order_counts()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'processing', count(*) filter (where private.order_status_group(o.status) = 'processing'),
    'on_the_way', count(*) filter (where private.order_status_group(o.status) = 'on_the_way'),
    'delivered', count(*) filter (where private.order_status_group(o.status) = 'delivered'),
    'cancelled', count(*) filter (where private.order_status_group(o.status) = 'cancelled')
  )
  from public.orders o
  where o.user_id = (select auth.uid());
$$;

-- Called from the invoker functions above, so it runs with the buyer's rights.
revoke all on function private.order_status_group(public.order_status) from public, anon, authenticated;
grant execute on function private.order_status_group(public.order_status) to authenticated;

revoke all on function
  public.list_orders(text, text, integer),
  public.get_order(uuid),
  public.order_counts()
from public, anon;
grant execute on function
  public.list_orders(text, text, integer),
  public.get_order(uuid),
  public.order_counts()
to authenticated;
