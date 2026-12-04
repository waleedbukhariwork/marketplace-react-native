-- Account deletion (ADR-043): a customer deletes their own account; past orders stay, detached and
-- without the delivery contact. Contract and security model: docs/DATABASE.md → Account deletion.

-- Null once the buyer's account is deleted. The foreign keys stay `restrict`: only
-- `delete_account` detaches history, so any other deletion of a buyer with orders still fails.
alter table public.checkouts alter column user_id drop not null;
alter table public.orders alter column user_id drop not null;

-- The one allowed checkout update: `delete_account` (which alone sets the setting, to the id it
-- deletes) detaching the buyer, which also strips the contact from the address snapshot.
create function private.detach_checkout()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.user_id is not null
    and new.user_id is null
    and pg_catalog.current_setting('electra.deleting_account', true) = old.user_id::text
    and pg_catalog.to_jsonb(new) - 'user_id' = pg_catalog.to_jsonb(old) - 'user_id'
  then
    -- City and province stay for tax and dispute records.
    new.address_snapshot := old.address_snapshot
      - array['label', 'recipient_name', 'phone_e164', 'area', 'street', 'landmark', 'postal_code'];
    return new;
  end if;
  raise exception 'checkouts rows cannot be changed or deleted' using errcode = '42501';
end;
$$;

drop trigger checkouts_immutable on public.checkouts;
create trigger checkouts_never_deleted before delete on public.checkouts
  for each row execute function private.reject_order_history_change();
create trigger checkouts_only_detached before update on public.checkouts
  for each row execute function private.detach_checkout();

create or replace function private.reject_order_snapshot_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_catalog.to_jsonb(new) - 'status' - 'updated_at'
    = pg_catalog.to_jsonb(old) - 'status' - 'updated_at'
  then
    return new;
  end if;
  -- Account deletion detaches the order from its buyer and changes nothing else.
  if old.user_id is not null
    and new.user_id is null
    and pg_catalog.current_setting('electra.deleting_account', true) = old.user_id::text
    and pg_catalog.to_jsonb(new) - 'user_id' - 'updated_at'
      = pg_catalog.to_jsonb(old) - 'user_id' - 'updated_at'
  then
    return new;
  end if;
  raise exception 'only the status of an order can change' using errcode = '42501';
end;
$$;

-- Public invoker wrapper → private definer (ADR-029). Refusals: docs/DATABASE.md → Account deletion.
create function private.delete_account()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- `place_order`'s lock: no order can be placed between the check below and the deletion.
  perform private.lock_buyer('cart', v_uid);

  if not exists (
    select 1 from public.profiles pr where pr.id = v_uid and pr.account_type = 'customer'
  ) or exists (select 1 from public.stores s where s.owner_id = v_uid) then
    raise exception 'only customers can delete their account here' using errcode = '42501';
  end if;

  -- Locked, so no status can reopen an order before it is detached.
  perform 1 from public.orders o where o.user_id = v_uid order by o.id for update;
  if exists (
    select 1 from public.orders o
    where o.user_id = v_uid
      and o.status in ('placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery')
  ) then
    raise exception 'orders are still open' using errcode = 'EL013';
  end if;

  perform pg_catalog.set_config('electra.deleting_account', v_uid::text, true);
  -- Orders first: they reference their checkout together with the buyer.
  update public.orders o set user_id = null where o.user_id = v_uid;
  update public.checkouts ch set user_id = null where ch.user_id = v_uid;
  perform pg_catalog.set_config('electra.deleting_account', '', true);

  -- Cascades to the profile, cart, wishlist and addresses, and to sessions and refresh tokens.
  delete from auth.users u where u.id = v_uid;
end;
$$;

create function public.delete_account()
returns void
language sql
volatile
security invoker
set search_path = ''
as $$
  select private.delete_account();
$$;

revoke all on function
  private.detach_checkout(),
  private.delete_account()
from public, anon, authenticated;
grant execute on function private.delete_account() to authenticated;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
