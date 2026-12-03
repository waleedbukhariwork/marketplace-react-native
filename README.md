# Electra Marketplace

A multi-vendor electronics marketplace for iOS and Android, launching in Pakistan. Customers discover and buy electronics; vendors run stores and sell. (Super Admin is a separate web app, not part of this repo.)

**Status:** foundation + authentication. Sign-up (customer or vendor), email verification, sign-in, password reset, session restoration, sign-out, and role-based routing are implemented against Supabase. Catalog, cart, orders and payments are not built yet.

## Tech stack

| Area                 | Choice                                                          |
| -------------------- | --------------------------------------------------------------- |
| App                  | Expo SDK 58, React Native 0.88, React 19.3, TypeScript (strict) |
| Navigation           | Expo Router (file-based, `Stack.Protected` guards)              |
| Backend              | Supabase: Auth, Postgres with Row Level Security                |
| Server state         | TanStack Query v5                                               |
| Forms                | react-hook-form + Zod v4                                        |
| Session storage      | expo-secure-store (Keychain / Keystore), chunked                |
| HTTP (external APIs) | native `fetch` wrapper with timeouts and typed errors           |
| Tests                | Jest 30 + jest-expo, @testing-library/react-native v14, pgTAP   |
| Lint/format          | ESLint (eslint-config-expo, flat config) + Prettier             |

## Prerequisites

- Node.js 20+ (developed on 22) and pnpm 12 (`corepack enable` or `npm i -g pnpm`)
- iOS: macOS with Xcode + Simulator, **or** the Expo Go app on a device
- Android: Android Studio emulator, **or** Expo Go on a device
- A Supabase project (hosted) for running the app
- For local database work and DB tests: Docker Desktop (the Supabase CLI is a dev dependency)

## Installation

```bash
pnpm install
```

The pnpm version is pinned in `package.json` (`packageManager`). Dependency install scripts are blocked unless approved in `pnpm-workspace.yaml` (`allowBuilds`). If a native library fails to resolve under pnpm's isolated layout, set `nodeLinker: hoisted` in `pnpm-workspace.yaml` and reinstall.

If `pnpm supabase --version` reports _"No matching Supabase CLI binary package found"_, the platform binary (an optional dependency) failed to download. Re-run `pnpm install` with a stable connection.

## Environment configuration

```bash
cp .env.example .env.local
```

Fill in from **Supabase Dashboard → Project Settings → API Keys**:

| Variable                               | Value                                        |
| -------------------------------------- | -------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`             | `https://<project-ref>.supabase.co`          |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the **publishable** key (`sb_publishable_…`) |

`EXPO_PUBLIC_*` values are embedded in the app bundle and readable by anyone with the app; they are not secrets. **Never** use the secret / `service_role` key; the app refuses to start if you do. `.env*` files (except `.env.example`) are git-ignored.

Restart with `pnpm start --clear` after changing env values.

## Supabase setup (hosted project)

1. **Apply the database migrations** (owner-only step; creates `profiles`, `stores`, RLS policies, sign-up trigger):
   ```bash
   pnpm supabase login
   pnpm supabase link --project-ref <project-ref>
   pnpm supabase db push --remote --dry-run   # preview
   pnpm supabase db push --remote             # apply
   pnpm supabase migration list --remote      # confirm
   ```
   Alternative: paste `supabase/migrations/20261201000000_profiles_and_stores.sql` into the Dashboard SQL editor.
2. **Authentication → Sign In / Providers → Email**: keep _Enable email provider_ and _Confirm email_ **on**. Set _Email OTP Length_ to **6** and _Email OTP Expiration_ to **900** seconds (15 minutes). Both must equal `src/config/otp.json`, which the app, `supabase/config.toml` and the email templates all follow.
3. **Authentication → Emails → Templates**: the app asks users to _type a code_, so the templates must contain `{{ .Token }}`:
   - _Confirm signup_: use `supabase/templates/confirmation.html`
   - _Reset password_: use `supabase/templates/recovery.html`

   With Supabase's default link-based templates, users will receive links instead of codes and **cannot complete verification or password reset in the app**. Re-paste both templates whenever `pnpm email:build` changes them (for example after changing the code expiry).

4. **Authentication → Policies / Password**: minimum length **8**, require **letters and digits** (matches client validation).
   Password changes: turn **on** the setting that requires the current password to update a password, and turn **off** "Secure password change" (the 24-hour reauthentication), matching `supabase/config.toml` (`require_current_password = true`, `secure_password_change = false`; ADR-042). Without the first, the server does not check the current password; with the second on, buyers signed in for more than a day cannot change their password in the app.
5. **Production email**: the built-in sender is limited to 2 emails per hour for the whole project. Configure custom SMTP (Authentication → Emails → SMTP) before real users sign up, then review **Authentication → Rate Limits** (emails per hour, token verifications). The app's 60-second resend cooldown mirrors Supabase's per-user email interval.
6. **Account deletion** (ADR-043): after the migrations, check once in the SQL editor that `postgres` may delete from `auth.users` (`select has_table_privilege('postgres', 'auth.users', 'delete')` returns `true`); `delete_account` runs as that role. Publish a web page where people can request deletion without the app, and enter its URL in Play Console → App content → Data safety (account deletion web link).

## Local development

```bash
pnpm start            # then press i (iOS) or a (Android), or scan the QR code with Expo Go
pnpm ios          # start + open iOS simulator
pnpm android      # start + open Android emulator
```

All native modules used (expo-secure-store, expo-symbols, etc.) are included in Expo Go, so no development build is required yet.

### Local Supabase (optional, Docker required)

```bash
pnpm db:start     # starts Postgres/Auth/etc. and applies migrations + seed
pnpm supabase status  # prints local URL, publishable key and the local mail inbox URL
pnpm db:reset     # re-apply migrations from scratch
pnpm db:types     # regenerate src/lib/supabase/database.types.ts from the schema (commit it)
pnpm db:types:check  # fail if the committed types drift from the migrations
```

Point `.env.local` at the local URL/key to develop against it. Verification and reset codes appear in the local mail inbox shown by `supabase status`. When testing on a physical device, replace `127.0.0.1` with your machine's LAN IP.

## Database migrations

- Migrations live in `supabase/migrations/` and are the only way the schema changes.
- New migration: `pnpm supabase migration new <name>`; then `pnpm db:reset` locally, `pnpm test:db`, `pnpm db:types`, and commit the regenerated types.
- Deploy: `pnpm supabase db push --remote` (linked project; the CLI targets the local database without `--remote`).
- Never edit a migration that has already been applied to a shared environment.

See [docs/DATABASE.md](docs/DATABASE.md).

## Seeding a staging project

The demo catalog (`supabase/seed.sql` and the seed images) may be loaded into a **staging or demo** Supabase project, **never production**: it creates nine vendor accounts and stores that do not exist, and its prices only resemble the market (ADR-045). The owner runs these steps; agents never do. Commands were checked against the installed CLI (`pnpm supabase --version`: 3.5.0) with `--help` only.

Every command below names the project explicitly with `--remote=$STAGING_REF`, so the project this checkout happens to be linked to never decides where data goes. Commands that reach the database may ask for the staging database password (or take `--password`).

1. **Prove the migrations locally first.** The migrations on this branch have never been run, not even locally (Docker was unavailable while they were written). With Docker running:

   ```bash
   pnpm db:reset && pnpm test:db && pnpm db:types:check
   ```

   Stop here if any of them fails.

2. **Build the seed files** (local only): `pnpm seed:build` (no diff expected) and `pnpm seed:images` (needs Google Chrome or `CHROME_PATH`; writes `supabase/seed-assets/`).

3. **Name the staging project and check it** (read-only):

   ```bash
   export STAGING_REF=<staging-project-ref>
   pnpm supabase projects list        # lists the projects you can access: confirm STAGING_REF is the staging one, not production
   pnpm supabase migration list --remote=$STAGING_REF   # local files against the staging history; changes nothing
   ```

   Then, in the staging project's SQL editor, `select has_table_privilege('postgres', 'auth.users', 'insert')` must return `true`: the seed creates the vendor accounts in `auth.users`.

4. **Apply the migrations and load the seed:**

   ```bash
   pnpm supabase db push --remote=$STAGING_REF --dry-run       # prints the migrations it would apply; changes nothing
   pnpm supabase db push --remote=$STAGING_REF --include-seed  # applies pending migrations, then runs supabase/seed.sql
   ```

   On staging this creates every schema object the migrations define (tables, policies, functions, the `product-images` bucket) and inserts the seed rows: 9 vendor users with profiles, 9 stores, categories, brands, delivery zones and cities, and the products, variants, specs and image rows. `--include-seed` runs the files in `[db.seed]` of `supabase/config.toml`. The seed only inserts (`on conflict do nothing`), so running it again adds nothing and **never updates** rows that already exist: a changed catalog does not reach staging this way.

   To replace the catalog on staging, `pnpm supabase db reset --remote=$STAGING_REF` resets the database to the current migrations and runs the seed (`--no-seed` skips it). Treat it as deleting **all** data in the staging database, including test buyers' carts, addresses and orders; never point it at anything but staging.

5. **Upload the seed images:**

   ```bash
   pnpm supabase seed buckets --remote=$STAGING_REF
   ```

   It seeds the buckets declared in `[storage.buckets]` of `supabase/config.toml` on staging: `product-images` with the declared settings (identical to the catalog migration's) and the objects in `supabase/seed-assets/product-images`, 55 keys × 3 widths under `seed/`. The help does not say whether it replaces existing objects or removes others; on staging the bucket holds nothing else.

6. **Verify** (read-only):

   ```bash
   pnpm supabase db query --remote=$STAGING_REF --read-only \
     "select (select count(*) from public.products) as products, (select count(*) from public.products where is_listed) as listed, (select count(*) from public.product_images) as images, (select count(*) from public.stores) as stores"
   pnpm supabase storage ls --remote=$STAGING_REF --recursive ss:///product-images/seed/phone-1
   curl -sI https://$STAGING_REF.supabase.co/storage/v1/object/public/product-images/seed/phone-1/640.webp
   ```

   Expect 737 products, 724 listed, 1389 images and 9 stores (as in [docs/DATABASE.md → Seed data](docs/DATABASE.md#seed-data)), three `.webp` objects, and `HTTP/2 200` with `content-type: image/webp`. Then point the app at staging and open a category: listings show photos and prices.

## Testing

```bash
pnpm test             # Jest: unit, component and navigation tests
pnpm test:watch
pnpm typecheck
pnpm lint
pnpm check        # all three
pnpm test:db      # pgTAP RLS/trigger tests against local Supabase (Docker)
```

## Brand assets

The logo and all app icons and splash images are generated from one definition:

```bash
pnpm brand:build   # writes assets/brand/*.svg and every platform PNG (requires Google Chrome)
```

Edit the mark in `scripts/brand/build-brand-assets.mjs`, never the PNGs directly.

Auth emails (verification and password-reset codes) are generated the same way:

```bash
pnpm email:build   # writes supabase/templates/confirmation.html and recovery.html
```

Paste each file into the matching template in **Supabase Dashboard → Authentication → Emails → Templates** (subjects: "Your Electra verification code", "Reset your Electra password"). Edit `scripts/brand/build-email-templates.mjs`, never the HTML directly.

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`:

- **App**: `pnpm check` (typecheck, lint including architecture boundaries, unit tests) and `pnpm format:check`.
- **Database**: starts a fresh local Postgres with every migration, runs the pgTAP security tests, and fails if `src/lib/supabase/database.types.ts` doesn't match the schema.

## Project structure

```text
src/
  app/                 Routes (thin): (auth)/…, customer/, vendor/, account-issue, index, _layout
  features/
    auth/              screens, components, hooks, services, schemas, navigation, providers
    customer/screens/  customer home (placeholder)
    vendor/screens/    vendor home (placeholder)
  components/ui/       design-system primitives
  components/form/     react-hook-form bindings
  components/shared/   root error boundary
  lib/                 supabase (client, storage, result), api, errors, forms, query, logger
  config/              env (validated), app constants, routes
  providers/           root providers
  i18n/                copy catalog (all user-visible text) and formatMessage
  theme/               design tokens, useTheme
  test-utils/          test helpers
supabase/              migrations, pgTAP tests, email templates, config.toml, seed.sql
docs/                  ARCHITECTURE, DATABASE, SECURITY, DECISIONS
```

## Troubleshooting

| Symptom                                                   | Fix                                                                                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Red screen: _Invalid app configuration_                   | `.env.local` missing/incomplete. Copy `.env.example`, fill values, `pnpm start --clear`.                                                                     |
| _A Supabase secret/service_role key was supplied_         | You used the wrong key. Use the publishable key, and rotate the exposed secret key.                                                                          |
| Sign-up works but no code arrives                         | Email template still link-based (see Supabase setup step 3), or built-in email rate limit hit; configure SMTP.                                               |
| _"We're finishing setting up your account"_ after sign-in | The user has no `profiles` row: migrations weren't applied before the user signed up. Apply migrations; for pre-existing users insert a profile row via SQL. |
| Code rejected as invalid/expired                          | Codes expire after 15 minutes and are single-use. Use _Resend code_ once its cooldown ends.                                                                  |
| Stale env values or odd bundling                          | `pnpm start --clear`.                                                                                                                                        |
| `supabase` CLI: no binary for platform                    | Re-run `pnpm install` (optional platform package failed to download).                                                                                        |
| Dependency mismatch warnings                              | `pnpm expo install --check` / `pnpm dlx expo-doctor`.                                                                                                        |
