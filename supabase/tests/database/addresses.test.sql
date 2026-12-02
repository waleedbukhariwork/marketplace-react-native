-- pgTAP: address policies and column grants, served-city checks, the 10-address limit and the
-- one-default rule (including writes nested in other triggers).
begin;

create extension if not exists pgtap with schema extensions;

select plan(30);

-- ---------------------------------------------------------------------------
-- Fixtures (superuser)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('d3010000-0000-0000-0000-000000000001', 'addr-a@test.local', '{"full_name": "Addr A", "account_type": "customer"}'),
  ('d3010000-0000-0000-0000-000000000002', 'addr-b@test.local', '{"full_name": "Addr B", "account_type": "customer"}'),
  ('d3010000-0000-0000-0000-000000000003', 'addr-v@test.local', '{"full_name": "Addr V", "account_type": "vendor"}');
insert into public.delivery_zones (id, key, fee_minor, min_days, max_days, is_active) values
  ('d3020000-0000-0000-0000-000000000001', 'addr_test_zone', 10000, 2, 4, true),
  ('d3020000-0000-0000-0000-000000000002', 'addr_test_off', 10000, 2, 4, false);
insert into public.cities (id, name, province, zone_id, is_active) values
  ('d3030000-0000-0000-0000-000000000001', 'Addrtown', 'Punjab', 'd3020000-0000-0000-0000-000000000001', true),
  ('d3030000-0000-0000-0000-000000000002', 'Addrclosed', 'Punjab', 'd3020000-0000-0000-0000-000000000001', false),
  ('d3030000-0000-0000-0000-000000000003', 'Addroffzone', 'Punjab', 'd3020000-0000-0000-0000-000000000002', true);

create function pg_temp.affected(p_sql text) returns integer language plpgsql as $$
declare n integer; begin execute p_sql; get diagnostics n = row_count; return n; end $$;

create function pg_temp.add(p_name text, p_default boolean default false,
  p_city uuid default 'd3030000-0000-0000-0000-000000000001') returns void language sql as $$
  insert into public.addresses (recipient_name, phone_e164, city_id, area, street, is_default)
  values (p_name, '+923001234567', p_city, 'Model Town', 'Street 1', p_default)
$$;

create function pg_temp.defaults() returns text language sql as $$
  select coalesce(string_agg(recipient_name, ' ' order by recipient_name), '') from public.addresses where is_default
$$;

-- ---------------------------------------------------------------------------
-- Customer A
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d3010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select lives_ok($$ select pg_temp.add('Home One') $$, 'a customer adds an address in a served city');
select results_eq(
  $$ select user_id, country_code, is_default from public.addresses $$,
  $$ values ('d3010000-0000-0000-0000-000000000001'::uuid, 'PK'::char(2), true) $$,
  'the owner and country are set by the server and the first address is the default');
select lives_ok($$ select pg_temp.add('Home Two') $$, 'a second address');
select is(pg_temp.defaults(), 'Home One', 'a second address does not take the default');
select lives_ok($$ select pg_temp.add('Home Three', true) $$, 'a third address chosen as default');
select is(pg_temp.defaults(), 'Home Three', 'choosing a default moves it');
select lives_ok($$ update public.addresses set is_default = false where recipient_name = 'Home Three' $$,
  'clearing the default is accepted');
select is(pg_temp.defaults(), 'Home Three', '... but ignored: the default moves only by choosing another');
select lives_ok($$ update public.addresses set is_default = true where recipient_name = 'Home One' $$,
  'choosing an earlier address');
select is(pg_temp.defaults(), 'Home One', 'moves the default back');

select throws_ok(
  $$ insert into public.addresses (user_id, recipient_name, phone_e164, city_id, area, street)
     values ('d3010000-0000-0000-0000-000000000002', 'Spoof', '+923001234567', 'd3030000-0000-0000-0000-000000000001', 'Area', 'Street') $$,
  '42501', null, 'a customer cannot add an address for someone else');
select throws_ok($$ update public.addresses set user_id = 'd3010000-0000-0000-0000-000000000002' $$, '42501', null,
  'an address cannot be given away');
select throws_ok($$ update public.addresses set country_code = 'AE' $$, '42501', null, 'the country cannot be changed');
select throws_ok($$ update public.addresses set created_at = now() - interval '1 year' $$, '42501', null,
  'timestamps cannot be written');
select throws_ok($$ select pg_temp.add('Closed City', false, 'd3030000-0000-0000-0000-000000000002') $$,
  '42501', null, 'an inactive city is refused');
select throws_ok($$ select pg_temp.add('Off Zone', false, 'd3030000-0000-0000-0000-000000000003') $$,
  '42501', null, 'a city in an inactive zone is refused');
select throws_ok(
  $$ update public.addresses set city_id = 'd3030000-0000-0000-0000-000000000002' where recipient_name = 'Home Two' $$,
  '42501', null, 'an address cannot move to an unserved city');
select throws_ok(
  $$ insert into public.addresses (recipient_name, phone_e164, city_id, area, street)
     values ('Bad Phone', '+92300123456', 'd3030000-0000-0000-0000-000000000001', 'Area', 'Street') $$,
  '23514', null, 'a malformed mobile number is refused');
reset role;

-- Spread the edit times (the trigger stamps them, and now() is fixed inside this transaction).
alter table public.addresses disable trigger addresses_before_write;
update public.addresses set updated_at = now() - interval '1 hour' where recipient_name = 'Home Two';
update public.addresses set updated_at = now() - interval '2 hours' where recipient_name = 'Home Three';
alter table public.addresses enable trigger addresses_before_write;

set local role authenticated;
select lives_ok($$ delete from public.addresses where recipient_name = 'Home One' $$, 'the owner deletes the default');
select is(pg_temp.defaults(), 'Home Two', 'the most recently edited remaining address becomes the default');
reset role;

-- ---------------------------------------------------------------------------
-- Other callers
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d3010000-0000-0000-0000-000000000002", "role": "authenticated"}', true);
select is((select count(*)::integer from public.addresses), 0, 'another buyer cannot read the addresses');
select is(pg_temp.affected($$ update public.addresses set area = 'Elsewhere' $$), 0, '... nor change them');
select is(pg_temp.affected($$ delete from public.addresses $$), 0, '... nor delete them');

select set_config('request.jwt.claims', '{"sub": "d3010000-0000-0000-0000-000000000003", "role": "authenticated"}', true);
select throws_ok($$ select pg_temp.add('Vendor Home') $$, '42501', null, 'a vendor cannot add addresses');
reset role;

set local role anon;
select throws_ok($$ select phone_e164 from public.addresses $$, '42501', null, 'anon cannot read addresses');
reset role;

-- ---------------------------------------------------------------------------
-- The 10-address limit (A has 2)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d3010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);
select lives_ok($$ select pg_temp.add('Fill ' || g) from generate_series(1, 8) g $$, 'up to 10 addresses');
select throws_ok($$ select pg_temp.add('Eleventh') $$, 'EL010', null, 'the 11th address is refused');
reset role;

-- ---------------------------------------------------------------------------
-- Writes nested in another trigger still get every rule except the default switch
-- ---------------------------------------------------------------------------
create temporary table nested_write (kind text);
create function pg_temp.nested_address_write() returns trigger language plpgsql as $$
begin
  if new.kind = 'backdate' then
    update public.addresses set created_at = '2000-01-01' where recipient_name = 'Home Two';
  else
    insert into public.addresses (user_id, recipient_name, phone_e164, city_id, area, street)
    values ('d3010000-0000-0000-0000-000000000001', 'Nested', '+923001234567',
      'd3030000-0000-0000-0000-000000000001', 'Model Town', 'Street 1');
  end if;
  return null;
end $$;
create trigger nested_write after insert on nested_write
  for each row execute function pg_temp.nested_address_write();

insert into nested_write values ('backdate');
select isnt((select created_at from public.addresses where recipient_name = 'Home Two'), '2000-01-01'::timestamptz,
  'a nested update cannot rewrite the creation time');
select throws_ok($$ insert into nested_write values ('insert') $$, 'EL010', null,
  'a nested insert cannot pass the 10-address limit');
select is((select count(*)::integer from public.addresses where is_default
  and user_id = 'd3010000-0000-0000-0000-000000000001'), 1, 'the buyer still has exactly one default');

select * from finish();
rollback;
