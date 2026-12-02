-- pgTAP tests for profiles/stores security. Run with: npm run test:db
-- (requires a running local stack: npm run db:start)
begin;

create extension if not exists pgtap with schema extensions;

select plan(25);

-- ---------------------------------------------------------------------------
-- Fixtures: create auth users as the superuser, exactly like GoTrue does.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'customer@test.local',
    '{"full_name": "  Ayesha Khan  ", "account_type": "customer"}'),
  ('22222222-2222-2222-2222-222222222222', 'vendor@test.local',
    '{"full_name": "Bilal Electronics", "account_type": "vendor"}'),
  ('33333333-3333-3333-3333-333333333333', 'attacker@test.local',
    '{"full_name": "", "account_type": "admin", "avatar_url": "https://evil.example/x.png"}');

-- ---------------------------------------------------------------------------
-- Trigger behaviour
-- ---------------------------------------------------------------------------
select is(
  (select account_type::text from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'customer', 'customer sign-up creates a customer profile');

select is(
  (select full_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Ayesha Khan', 'full_name is trimmed');

select is(
  (select account_type::text from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
  'vendor', 'vendor sign-up creates a vendor profile');

select is(
  (select account_type::text from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  'customer', 'unknown account_type in metadata falls back to customer');

select is(
  (select full_name from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  null, 'empty full_name becomes NULL');

select is(
  (select avatar_url from public.profiles where id = '33333333-3333-3333-3333-333333333333'),
  null, 'avatar_url is never taken from sign-up metadata');

-- ---------------------------------------------------------------------------
-- Anonymous role
-- ---------------------------------------------------------------------------
set local role anon;

select throws_ok(
  $$ select * from public.profiles $$,
  '42501', null, 'anon has no privileges on profiles');

select throws_ok(
  $$ select * from public.stores $$,
  '42501', null, 'anon has no privileges on stores');

reset role;

-- ---------------------------------------------------------------------------
-- Customer
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(
  (select count(*)::int from public.profiles), 1,
  'customer sees only their own profile');

select lives_ok(
  $$ update public.profiles set full_name = 'Ayesha K.' where id = '11111111-1111-1111-1111-111111111111' $$,
  'customer can update their own full_name');

select throws_ok(
  $$ update public.profiles set account_type = 'vendor' where id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'customer cannot change their account_type');

select is_empty(
  $$ update public.profiles set full_name = 'hijacked' where id = '22222222-2222-2222-2222-222222222222' returning id $$,
  'customer cannot update another user''s profile');

select throws_ok(
  $$ insert into public.profiles (id, full_name) values ('44444444-4444-4444-4444-444444444444', 'x') $$,
  '42501', null, 'clients cannot insert profiles');

select throws_ok(
  $$ insert into public.stores (store_name, slug) values ('Customer Shop', 'customer-shop') $$,
  '42501', null, 'customers cannot create stores');

reset role;

-- ---------------------------------------------------------------------------
-- Vendor
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select lives_ok(
  $$ insert into public.stores (store_name, slug) values ('Bilal Electronics', 'bilal-electronics') $$,
  'vendor can create a store');

-- A pending store is visible only through the owner policy, so seeing it proves ownership.
select results_eq(
  $$ select status::text from public.stores where slug = 'bilal-electronics' $$,
  $$ values ('pending') $$,
  'store is owned by the caller and starts pending');

select throws_ok(
  $$ select owner_id from public.stores $$,
  '42501', null, 'even the owner cannot select owner_id');

select throws_ok(
  $$ insert into public.stores (store_name, slug) values ('Second', 'second-store') $$,
  '23505', null, 'vendor cannot create a second store');

select throws_ok(
  $$ insert into public.stores (owner_id, store_name, slug)
     values ('11111111-1111-1111-1111-111111111111', 'Spoofed', 'spoofed') $$,
  '42501', null, 'vendor cannot choose owner_id');

select throws_ok(
  $$ update public.stores set status = 'active' $$,
  '42501', null, 'vendor cannot change store status');

select lives_ok(
  $$ update public.stores set description = 'Phones and laptops' $$,
  'vendor can update permitted store columns');

select throws_ok(
  $$ delete from public.stores $$,
  '42501', null, 'vendor cannot delete stores');

reset role;

-- Other users see a store only once it is active (the public catalog shows its seller).
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(
  (select count(*)::int from public.stores where slug = 'bilal-electronics'), 0,
  'customer cannot read another user''s pending store');

reset role;
update public.stores set status = 'active' where owner_id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(
  (select count(*)::int from public.stores where slug = 'bilal-electronics'), 1,
  'customer can read another user''s active store');

select throws_ok(
  $$ select owner_id from public.stores where slug = 'bilal-electronics' $$,
  '42501', null, 'customer cannot read the owner of an active store');

reset role;

select * from finish();
rollback;
