-- A customer's notification choices, stored on the account so sending can honour them (ADR-044).
-- Contract and security model: docs/DATABASE.md → Notification preferences.

create table public.notification_preferences (
  -- The primary key indexes the policy column; the row goes with the account (ADR-043).
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  order_updates boolean not null default true,
  price_drops boolean not null default true,
  -- Marketing is opt-in.
  offers boolean not null default false,
  updated_at timestamptz not null default now()
);

comment on table public.notification_preferences is
  'No row means the column defaults: the app writes one on the first change.';

create trigger notification_preferences_set_updated_at
  before update on public.notification_preferences
  for each row execute function private.set_updated_at();

alter table public.notification_preferences enable row level security;

revoke all on table public.notification_preferences from anon, authenticated;

-- `user_id` is readable because an upsert's conflict target names it; RLS limits rows to the caller.
grant select (user_id, order_updates, price_drops, offers, updated_at)
  on table public.notification_preferences to authenticated;
-- The choices only: the owner comes from the default and the timestamp from the trigger.
grant insert (order_updates, price_drops, offers) on table public.notification_preferences to authenticated;
grant update (order_updates, price_drops, offers) on table public.notification_preferences to authenticated;

create policy "notification_preferences: owner can read"
  on public.notification_preferences for select to authenticated
  using ((select auth.uid()) = user_id);

-- Customers only: vendors keep the vendor area and receive no shop notifications.
create policy "notification_preferences: customers can create their own"
  on public.notification_preferences for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.account_type = 'customer'
    )
  );

create policy "notification_preferences: owner can update"
  on public.notification_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
