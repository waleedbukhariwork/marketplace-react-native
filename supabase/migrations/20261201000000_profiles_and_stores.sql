-- =============================================================================
-- Electra Marketplace: identity foundation (profiles + vendor stores)
--
-- Security model (see docs/DATABASE.md and docs/SECURITY.md):
--   * The mobile app is an untrusted client using the publishable key.
--   * Every table in `public` has RLS enabled AND explicit, minimal grants.
--     Supabase may grant ALL on new public tables to anon/authenticated by default,
--     so each table first revokes everything and grants back only what is needed.
--   * Column-level grants make privileged columns (account_type, status, owner_id)
--     unwritable by clients regardless of RLS policy shape.
--   * Profiles are created only by a SECURITY DEFINER trigger on auth.users.
--   * Helper/trigger functions live in the non-exposed `private` schema.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Private schema for functions that must never be callable through the Data API.
-- -----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Enumerated types
-- -----------------------------------------------------------------------------

-- Self-selectable account types only. Privileged roles (e.g. platform admin) must
-- NEVER be added to this enum: they belong in auth app_metadata or a separate
-- table writable only by the service role, so that sign-up metadata can never
-- grant them.
create type public.account_type as enum ('customer', 'vendor');

-- Store lifecycle. New stores start `pending`; only trusted backend code (service
-- role / future admin tooling) may change status.
create type public.store_status as enum ('pending', 'active', 'suspended', 'closed');

-- -----------------------------------------------------------------------------
-- Shared trigger: maintain updated_at
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles: one row per auth user, created by trigger.
-- Email is deliberately NOT duplicated here: auth.users is the source of truth and
-- a copy would need sync logic for email changes. The client reads it from the session.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text
    check (full_name is null or char_length(full_name) between 1 and 100),
  account_type public.account_type not null default 'customer',
  avatar_url text
    check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 2048)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Application profile for each auth user. Inserted only by private.handle_new_user().';
comment on column public.profiles.account_type is
  'customer | vendor. Set once at sign-up by trigger; not updatable by clients (no column grant).';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
-- Only these columns are client-updatable. account_type, id, timestamps are not.
grant update (full_name, avatar_url) on table public.profiles to authenticated;

create policy "profiles: owner can read"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: owner can update permitted columns"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No INSERT or DELETE policies: profiles are created by the auth trigger and removed
-- by the ON DELETE CASCADE from auth.users.

-- -----------------------------------------------------------------------------
-- Profile creation on sign-up.
--
-- raw_user_meta_data is fully client-controlled, so it is sanitised, never trusted:
--   * account_type: anything other than exactly 'vendor' becomes 'customer'.
--     Unknown values (e.g. 'admin') cannot escalate because the enum has no
--     privileged members, and we do not raise, so a tampered request still yields
--     the least-privileged account rather than a confusing failure.
--   * full_name: trimmed, empty -> NULL, truncated to the column limit, so malformed
--     metadata can never make sign-up fail inside the auth transaction.
--   * avatar_url is NOT read from metadata.
-- ON CONFLICT DO NOTHING makes the trigger idempotent (no duplicate profiles).
-- -----------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_type text := new.raw_user_meta_data ->> 'account_type';
  requested_name text := nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), '');
begin
  insert into public.profiles (id, full_name, account_type)
  values (
    new.id,
    pg_catalog.left(requested_name, 100),
    case
      when requested_type = 'vendor' then 'vendor'::public.account_type
      else 'customer'::public.account_type
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;
revoke all on function private.set_updated_at() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- stores: a vendor's storefront. Currently one store per vendor (unique owner_id);
-- relax that constraint if multi-store vendors become a product requirement.
-- -----------------------------------------------------------------------------
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  -- Defaults to the caller; clients have no column grant on owner_id, so they can
  -- neither choose nor change ownership.
  owner_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  store_name text not null
    check (char_length(btrim(store_name)) between 2 and 80),
  slug text not null
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  description text
    check (description is null or char_length(description) <= 2000),
  logo_url text
    check (logo_url is null or (logo_url ~ '^https://' and char_length(logo_url) <= 2048)),
  status public.store_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stores_owner_id_key unique (owner_id),
  constraint stores_slug_key unique (slug)
);

comment on table public.stores is
  'Vendor storefronts. Status is moderated by trusted backend code only.';

-- The unique constraints above create btree indexes on owner_id (used by RLS) and slug.
create index stores_status_idx on public.stores (status);

create trigger stores_set_updated_at
  before update on public.stores
  for each row execute function private.set_updated_at();

alter table public.stores enable row level security;

revoke all on table public.stores from anon, authenticated;
grant select on table public.stores to authenticated;
-- owner_id (defaulted), status (defaulted) and id are intentionally not insertable.
grant insert (store_name, slug, description, logo_url) on table public.stores to authenticated;
-- slug is immutable after creation (stable URLs); status/owner_id are not client-writable.
grant update (store_name, description, logo_url) on table public.stores to authenticated;

create policy "stores: owner can read"
  on public.stores
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

-- Only vendor accounts can create a store, and only for themselves.
-- The profiles subquery is evaluated under the caller's RLS, which exposes only
-- their own profile row, so there is no cross-table recursion.
create policy "stores: vendors can create their own store"
  on public.stores
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.account_type = 'vendor'
    )
  );

create policy "stores: owner can update permitted columns"
  on public.stores
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

-- No DELETE policy: closing a store is a status change done by trusted code, which
-- preserves history once orders reference stores.
