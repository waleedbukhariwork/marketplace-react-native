-- =============================================================================
-- Electra Marketplace: delivery addresses
--
-- A buyer's saved addresses, private to them (plan B). Phone numbers and street addresses are
-- personal data: readable only by their owner, never logged.
--   * `user_id` defaults to auth.uid() and is not client-writable; every policy compares it with
--     (select auth.uid()). Only customers can add addresses (vendors do not buy in this phase).
--   * At most 10 per buyer. A buyer with any address always has exactly one default: the first
--     address becomes the default, choosing another default moves it, and deleting the default
--     promotes the most recently edited remaining address (owner decision, M7).
--   * All of that runs under a per-buyer lock, so concurrent writes cannot pass the limit or
--     leave two defaults or none.
--   * An address can only point at a city that is currently served.
-- =============================================================================

create type public.address_label as enum ('home', 'work', 'other');

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  label public.address_label not null default 'home',
  recipient_name text not null
    check (recipient_name = btrim(recipient_name) and char_length(recipient_name) between 2 and 100),
  -- Pakistani mobile numbers only while delivery is Pakistan-only.
  phone_e164 text not null check (phone_e164 ~ '^\+923[0-9]{9}$'),
  city_id uuid not null references public.cities (id) on delete restrict,
  area text not null check (area = btrim(area) and char_length(area) between 2 and 100),
  street text not null check (street = btrim(street) and char_length(street) between 3 and 200),
  landmark text check (landmark is null or (landmark = btrim(landmark) and char_length(landmark) between 2 and 100)),
  postal_code text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  country_code char(2) not null default 'PK' check (country_code = 'PK'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.addresses.phone_e164 is
  'Personal data: the courier calls it before delivery. Never log it.';
comment on column public.addresses.is_default is
  'Exactly one per buyer with addresses; maintained by triggers.';

create unique index addresses_one_default_idx on public.addresses (user_id) where is_default;
create index addresses_user_idx on public.addresses (user_id, updated_at desc);
create index addresses_city_idx on public.addresses (city_id);

-- Takes the caller's lock before any row is touched. A client writes only its own rows (RLS), so
-- this is the owner's lock taken ahead of row locks: two writes by one buyer queue instead of
-- deadlocking on each other's default switch.
create function private.addresses_lock_caller()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('addresses:' || auth.uid()::text, 0));
  end if;
  return null;
end;
$$;

create function private.addresses_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The default switch below and the promotion after a delete change `is_default` alone; any
  -- other nested write gets every rule.
  if pg_catalog.pg_trigger_depth() > 1
    and tg_op = 'UPDATE'
    and pg_catalog.to_jsonb(new) - 'is_default' = pg_catalog.to_jsonb(old) - 'is_default'
  then
    return new;
  end if;

  -- Writes without a JWT (trusted code) were not locked by the statement trigger.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('addresses:' || new.user_id::text, 0));

  if tg_op = 'INSERT' then
    if (select count(*) from public.addresses a where a.user_id = new.user_id) >= 10 then
      raise exception 'address book is full' using errcode = 'EL010';
    end if;
    new.created_at := pg_catalog.now();
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    new.country_code := old.country_code;
    -- The default moves by choosing another address, never by clearing it.
    if old.is_default then
      new.is_default := true;
    end if;
  end if;

  if not new.is_default and not exists (
    select 1 from public.addresses a where a.user_id = new.user_id and a.is_default and a.id <> new.id
  ) then
    new.is_default := true;
  end if;

  -- Cleared before this row is written, so the one-default index never sees two.
  if new.is_default and (tg_op = 'INSERT' or not old.is_default) then
    update public.addresses a set is_default = false
    where a.user_id = new.user_id and a.is_default and a.id <> new.id;
  end if;

  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create function private.addresses_after_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_default then
    update public.addresses a set is_default = true
    where a.id = (
      select r.id from public.addresses r
      where r.user_id = old.user_id
      order by r.updated_at desc, r.id desc
      limit 1
    );
  end if;
  return null;
end;
$$;

create trigger addresses_lock_caller
  before insert or update or delete on public.addresses
  for each statement execute function private.addresses_lock_caller();

create trigger addresses_before_write
  before insert or update on public.addresses
  for each row execute function private.addresses_before_write();

create trigger addresses_after_delete
  after delete on public.addresses
  for each row execute function private.addresses_after_delete();

revoke all on function
  private.addresses_lock_caller(),
  private.addresses_before_write(),
  private.addresses_after_delete()
from public, anon, authenticated;

alter table public.addresses enable row level security;

revoke all on table public.addresses from anon, authenticated;

grant select (
  id, user_id, label, recipient_name, phone_e164, city_id, area, street, landmark, postal_code,
  country_code, is_default, created_at, updated_at
) on table public.addresses to authenticated;
-- User-editable fields only: owner, country and timestamps are set by defaults and triggers.
grant insert (label, recipient_name, phone_e164, city_id, area, street, landmark, postal_code, is_default)
  on table public.addresses to authenticated;
grant update (label, recipient_name, phone_e164, city_id, area, street, landmark, postal_code, is_default)
  on table public.addresses to authenticated;
grant delete on table public.addresses to authenticated;

create policy "addresses: owner can read"
  on public.addresses for select to authenticated
  using ((select auth.uid()) = user_id);

-- The cities subquery runs under the cities policy, so only served cities pass.
create policy "addresses: customers can add addresses in served cities"
  on public.addresses for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.account_type = 'customer'
    )
    and exists (select 1 from public.cities c where c.id = city_id)
  );

create policy "addresses: owner can edit addresses in served cities"
  on public.addresses for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.cities c where c.id = city_id)
  );

create policy "addresses: owner can delete"
  on public.addresses for delete to authenticated
  using ((select auth.uid()) = user_id);
