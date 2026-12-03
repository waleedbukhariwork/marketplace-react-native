-- pgTAP: notification preference defaults, the upsert the app sends, owner-only access, server-set
-- columns, customers only, and removal with the account.
begin;

create extension if not exists pgtap with schema extensions;

select plan(20);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d7010000-0000-0000-0000-000000000001', 'notify-a@test.local', '{"full_name": "Notify A", "account_type": "customer"}'),
  ('d7010000-0000-0000-0000-000000000002', 'notify-b@test.local', '{"full_name": "Notify B", "account_type": "customer"}'),
  ('d7010000-0000-0000-0000-000000000003', 'notify-v@test.local', '{"full_name": "Notify V", "account_type": "vendor"}');

create function pg_temp.affected(p_sql text) returns integer language plpgsql as $$
declare n integer; begin execute p_sql; get diagnostics n = row_count; return n; end $$;

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true)
$$;

-- The statement PostgREST runs for the app's upsert of one choice.
create function pg_temp.set_choice(p_column text, p_value boolean) returns void language plpgsql as $$
begin
  execute format(
    'insert into public.notification_preferences (%1$I) values (%2$L) '
    'on conflict (user_id) do update set %1$I = excluded.%1$I '
    'returning user_id, order_updates, price_drops, offers, updated_at',
    p_column, p_value);
end $$;

create function pg_temp.choices(p_id uuid) returns table (order_updates boolean, price_drops boolean, offers boolean)
language sql as $$
  select np.order_updates, np.price_drops, np.offers from public.notification_preferences np where np.user_id = p_id
$$;

set local role authenticated;
select pg_temp.as_user('d7010000-0000-0000-0000-000000000001');

select is_empty($$ select user_id from public.notification_preferences $$, 'a new customer has no row yet');
select lives_ok($$ select pg_temp.set_choice('price_drops', false) $$, 'the first change creates the row');
select results_eq(
  $$ select user_id, order_updates, price_drops, offers from public.notification_preferences $$,
  $$ values ('d7010000-0000-0000-0000-000000000001'::uuid, true, false, false) $$,
  'the owner is set by the server and the other choices keep their defaults (offers opt-in)');
select lives_ok($$ select pg_temp.set_choice('offers', true) $$, 'a later change updates the same row');
select results_eq(
  $$ select * from pg_temp.choices('d7010000-0000-0000-0000-000000000001') $$,
  $$ values (true, false, true) $$,
  '... changing only that choice');

select throws_ok(
  $$ insert into public.notification_preferences (user_id, offers) values ('d7010000-0000-0000-0000-000000000002', true) $$,
  '42501', null, 'a customer cannot create preferences for someone else');
select throws_ok(
  $$ update public.notification_preferences set user_id = 'd7010000-0000-0000-0000-000000000002' $$,
  '42501', null, 'preferences cannot be given away');
select throws_ok(
  $$ update public.notification_preferences set updated_at = now() - interval '1 year' $$,
  '42501', null, 'the timestamp cannot be written');
select throws_ok($$ delete from public.notification_preferences $$, '42501', null, 'clients cannot delete the row');
reset role;

-- Backdated with the trigger off (it stamps every update, and now() is fixed in this transaction).
alter table public.notification_preferences disable trigger notification_preferences_set_updated_at;
update public.notification_preferences set updated_at = now() - interval '1 day'
where user_id = 'd7010000-0000-0000-0000-000000000001';
alter table public.notification_preferences enable trigger notification_preferences_set_updated_at;
set local role authenticated;
select pg_temp.set_choice('order_updates', false);
select is(
  (select updated_at from public.notification_preferences), now(),
  'a change stamps the update time');

select pg_temp.as_user('d7010000-0000-0000-0000-000000000002');
select is_empty($$ select user_id from public.notification_preferences $$,
  'another buyer cannot read the preferences');
select is(pg_temp.affected($$ update public.notification_preferences set offers = false $$), 0,
  '... nor change them');
select lives_ok($$ select pg_temp.set_choice('offers', true) $$, 'another buyer saves their own choice');
reset role;

select results_eq(
  $$ select * from pg_temp.choices('d7010000-0000-0000-0000-000000000001') $$,
  $$ values (false, false, true) $$,
  '... without touching the first buyer''s row');

set local role authenticated;
select pg_temp.as_user('d7010000-0000-0000-0000-000000000003');
select throws_ok($$ select pg_temp.set_choice('offers', true) $$, '42501', null,
  'a vendor cannot have notification preferences');
reset role;

set local role anon;
select throws_ok($$ select offers from public.notification_preferences $$, '42501', null,
  'anon cannot read preferences');
select throws_ok($$ insert into public.notification_preferences (offers) values (true) $$, '42501', null,
  'anon cannot write preferences');
reset role;

set local role authenticated;
select pg_temp.as_user('d7010000-0000-0000-0000-000000000001');
select lives_ok($$ select public.delete_account() $$, 'the first buyer deletes their account');
reset role;

select is_empty(
  $$ select user_id from public.notification_preferences where user_id = 'd7010000-0000-0000-0000-000000000001' $$,
  'their preferences are deleted with it');
select isnt_empty(
  $$ select user_id from public.notification_preferences where user_id = 'd7010000-0000-0000-0000-000000000002' $$,
  'other buyers keep theirs');

select * from finish();
rollback;
