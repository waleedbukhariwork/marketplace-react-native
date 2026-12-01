# Database

Supabase Postgres. Source of truth: `supabase/migrations/`. Security tests: `supabase/tests/database/`.

## Schemas

| Schema    | Exposed via Data API  | Contents                                                       |
| --------- | --------------------- | -------------------------------------------------------------- |
| `public`  | yes                   | application tables, enums                                      |
| `private` | **no**                | trigger/helper functions (`set_updated_at`, `handle_new_user`) |
| `auth`    | no (Supabase-managed) | `auth.users` etc.                                              |

## Enums

- `public.account_type`: `customer | vendor`. Self-selectable only. Privileged roles (admin) must never be added here; see SECURITY.md.
- `public.store_status`: `pending | active | suspended | closed`. Changed only by trusted backend code.

## Tables

### `public.profiles`

| Column                     | Type           | Notes                                       |
| -------------------------- | -------------- | ------------------------------------------- |
| `id`                       | uuid PK        | FK → `auth.users(id)` **on delete cascade** |
| `full_name`                | text, nullable | 1–100 chars when present                    |
| `account_type`             | `account_type` | default `customer`; set once by trigger     |
| `avatar_url`               | text, nullable | must start with `https://`, ≤ 2048 chars    |
| `created_at`, `updated_at` | timestamptz    | `updated_at` maintained by trigger          |

Email is intentionally **not** copied here: `auth.users.email` is authoritative and a copy would need sync logic on email change.

### `public.stores`

| Column                     | Type           | Notes                                                                                              |
| -------------------------- | -------------- | -------------------------------------------------------------------------------------------------- |
| `id`                       | uuid PK        | `gen_random_uuid()`                                                                                |
| `owner_id`                 | uuid           | FK → `profiles(id)` on delete cascade; **unique** (one store per vendor); defaults to `auth.uid()` |
| `store_name`               | text           | 2–80 chars (trimmed)                                                                               |
| `slug`                     | text           | unique, `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–60 chars; immutable from the client                          |
| `description`              | text, nullable | ≤ 2000 chars                                                                                       |
| `logo_url`                 | text, nullable | `https://`, ≤ 2048 chars                                                                           |
| `status`                   | `store_status` | default `pending`                                                                                  |
| `created_at`, `updated_at` | timestamptz    |                                                                                                    |

Indexes: PK, unique `owner_id` (also serves RLS lookups), unique `slug`, `stores_status_idx`.

Relationships: `auth.users 1─1 profiles 1─0..1 stores`.

> Before orders reference stores, change `stores.owner_id … on delete cascade` to `restrict` (or soft-delete) so deleting a user cannot erase commercial history.

## Privileges (grants)

Supabase may grant all privileges on new `public` tables to `anon` and `authenticated`. Each table therefore starts with `revoke all … from anon, authenticated` and grants back only:

| Table    | `anon` | `authenticated`                                                                                            |
| -------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| profiles | none   | `select`; `update (full_name, avatar_url)`                                                                 |
| stores   | none   | `select`; `insert (store_name, slug, description, logo_url)`; `update (store_name, description, logo_url)` |

Column-level grants make `account_type`, `owner_id`, `status`, `slug` (after insert), `id` and timestamps unwritable by clients **regardless of policy shape**: such writes fail with `42501` before RLS runs.

## Row Level Security policies

RLS is enabled on both tables. All policies are `to authenticated` and use `(select auth.uid())` (evaluated once per statement).

| Policy                                       | Op     | Rule                                                                           |
| -------------------------------------------- | ------ | ------------------------------------------------------------------------------ |
| profiles: owner can read                     | select | `auth.uid() = id`                                                              |
| profiles: owner can update permitted columns | update | using/with check `auth.uid() = id`                                             |
| stores: owner can read                       | select | `auth.uid() = owner_id`                                                        |
| stores: vendors can create their own store   | insert | `auth.uid() = owner_id` **and** caller's profile has `account_type = 'vendor'` |
| stores: owner can update permitted columns   | update | using/with check `auth.uid() = owner_id`                                       |

No INSERT/DELETE policies on `profiles` (trigger-created, cascade-deleted). No DELETE policy on `stores` (closing is a status change by trusted code). The vendor check in the store insert policy reads `profiles` under the caller's own RLS (only their row is visible), so there is no policy recursion.

Not yet implemented (by design): public read of `active` stores (arrives with the catalog), admin access (separate service-role backend).

## Database-side sign-up behaviour

Trigger `on_auth_user_created` (after insert on `auth.users`) → `private.handle_new_user()`:

- `security definer`, `set search_path = ''`, fully-qualified names, `execute` revoked from `public/anon/authenticated`, lives in the non-exposed `private` schema.
- Reads **untrusted** `raw_user_meta_data`:
  - `account_type`: exactly `'vendor'` → vendor; anything else (missing, `'admin'`, garbage) → `customer`. It never raises, so tampering yields the least-privileged account.
  - `full_name`: trimmed, empty → NULL, truncated to 100 chars, so it can never fail the sign-up transaction.
  - `avatar_url` is ignored.
- `insert … on conflict (id) do nothing`: idempotent, no duplicate profiles.

Because the trigger runs in the same transaction as the `auth.users` insert, every user created after this migration has a profile. Users created **before** the migration was applied do not; the app routes them to `/account-issue`. Backfill with:

```sql
insert into public.profiles (id) select id from auth.users on conflict do nothing;
```

`account_type` changes after sign-up are possible only with the service role (e.g. future admin tooling).

## Storage strategy (planned, not yet created)

No buckets or storage policies exist yet, because no upload feature exists. Planned design:

| Bucket           | Public                | Path                                   | Write                                                          | Read                                      | Limits              |
| ---------------- | --------------------- | -------------------------------------- | -------------------------------------------------------------- | ----------------------------------------- | ------------------- |
| `avatars`        | no (signed URLs)      | `<user_id>/<uuid>.<ext>`               | owner only: `(storage.foldername(name))[1] = auth.uid()::text` | authenticated                             | 2 MB; jpeg/png/webp |
| `store-logos`    | yes (served publicly) | `<store_id>/<uuid>.<ext>`              | store owner (join `stores.owner_id`)                           | public, with get-only filter (no listing) | 2 MB; jpeg/png/webp |
| `product-images` | yes                   | `<store_id>/<product_id>/<uuid>.<ext>` | store owner of an active store                                 | public, get-only                          | 5 MB; jpeg/png/webp |

All via migrations (`insert into storage.buckets …` with size/MIME limits per current Supabase docs) plus pgTAP tests. Verify bucket-limit SQL against the current Supabase Storage docs when implementing.

## Migration workflow

```bash
pnpm supabase migration new <descriptive_name>   # creates supabase/migrations/<timestamp>_<name>.sql
pnpm db:reset                                 # apply all migrations + seed to local DB
pnpm test:db                                  # pgTAP tests
pnpm db:types                                 # regenerate src/lib/supabase/database.types.ts
pnpm db:types:check                           # fails if the committed types drift from the migrations (CI)
pnpm supabase db push                         # OWNER ONLY: apply to the linked hosted project
```

Rules: never edit an applied migration; every new table follows the RLS + revoke + explicit grant pattern; every policy gets allow **and** deny tests; update this document in the same change.

## Generated types

`src/lib/supabase/database.types.ts` is generated from the migrations with `pnpm db:types` and must be committed. CI regenerates it against a fresh database and fails on any difference. The current file was written by hand to match the first migration; the first `pnpm db:types` run replaces it with generator output, which must then be committed.

## Tests

`supabase/tests/database/profiles_and_stores.test.sql` (22 pgTAP assertions) covers: trigger sanitisation (trimmed names, tampered `account_type`, ignored avatar), anon denial, own-row visibility, permitted vs. forbidden column updates, cross-user update isolation, client profile insert denial, customer store-creation denial, vendor store creation (owner/status defaults), one-store limit, spoofed `owner_id`, status changes, deletes, and cross-user store reads.
