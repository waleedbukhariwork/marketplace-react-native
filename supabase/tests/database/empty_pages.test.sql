-- pgTAP: a buyer with nothing saved or ordered gets an empty first page, not 55000.
-- Its own file, so these are the session's first calls: a plan cached from a full page hid the bug.
begin;

create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d8010000-0000-0000-0000-000000000001', 'empty-a@test.local', '{"full_name": "Empty A", "account_type": "customer"}');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "d8010000-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select is(public.list_wishlist(), '{"items": [], "next_cursor": null}'::jsonb,
  'an empty wishlist is an empty page');
select is(public.list_orders('on_the_way', null, 1), '{"items": [], "next_cursor": null}'::jsonb,
  'an empty status group is an empty page');
select is(public.list_orders(), '{"items": [], "next_cursor": null}'::jsonb,
  'no orders at all is an empty page');
select is(public.list_orders('processing', null, 1) -> 'items', '[]'::jsonb,
  'another empty group is an empty page');

reset role;

select * from finish();
rollback;
