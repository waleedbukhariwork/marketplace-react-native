# Electra Marketplace

A multi-vendor electronics marketplace app for iOS and Android, built with React Native and Supabase.

Electra is a hands-on engineering project, not a product on the market. It was built to practise engineering a real product end to end with AI assistance, and to hold that work to a production standard: security enforced in the database, rules enforced by tooling, and every decision written down.

Most of the code was written with AI. The architecture, the security model and the quality bar were decided by the author, and the tooling checks them on every change. Feedback is welcome: open an issue if you find something wrong.

## Features

**Buyers**

- Guest browsing, with sign-in as a modal that returns you to where you were
- Email sign-up with one-time codes, password reset, session restore
- Home with categories and product rails; categories; listings with sorting, filters that only show what applies, live result counts and pagination
- Search with suggestions, typo correction, recent and popular searches
- Product page with variants, a delivery estimate for the buyer's city, and full-screen photos (zoom, pull down to close)
- Wishlist and an account-only cart, priced by the server
- Checkout with cash on delivery, one order per seller, and an order confirmation
- Order history grouped by status, and order details
- Account: profile, password change with the current password, sign out other devices, notification preferences, address book, account deletion (past orders kept, anonymised)

**Across the app**

- Offline handling: an offline banner, queries pause, writes fail fast
- Loading skeletons with a synced shimmer
- Dark mode, screen reader labels, 48-pt touch targets, Dynamic Type, Reduce Motion
- Right-to-left-safe layout
- Native iOS and Android tabs and headers

**Vendors** have role-based routing and a placeholder home; the vendor app and the Super Admin web app are separate work, not in this repository.

## How it is built

The rules live in [AGENTS.md](AGENTS.md) and apply to every change, whoever or whatever writes it. Most are enforced automatically:

| Rule                                                          | Enforced by                                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Security is enforced in the database, never the UI            | Row Level Security, column-level grants, pgTAP tests for allowed and denied cases     |
| One layering: route → screen → hook → service → database      | Custom ESLint rules; a screen that calls the database fails the build                 |
| Shared logic lives in one place                               | A table of building blocks in AGENTS.md, used instead of re-implementing              |
| Prices, totals, stock and delivery dates come from the server | Postgres functions; the app only displays them                                        |
| One import and export standard, no cycles                     | TypeScript `verbatimModuleSyntax` and ESLint                                          |
| Comments explain why, in at most two lines                    | A custom ESLint rule                                                                  |
| Every significant decision is recorded                        | [docs/DECISIONS.md](docs/DECISIONS.md): 53 decisions, each with rejected alternatives |

Numbers at the time of writing: 666 Jest tests in 105 suites, and 15 pgTAP database test files.

## Architecture

```text
src/app (route)           thin: re-exports a screen; layouts own the guards
  → features/<f>/screens  compose components and read hooks; no data access
  → features/<f>/hooks    TanStack Query with central query keys
  → features/<f>/services the only code that calls Supabase; returns typed data or throws AppError
  → lib/supabase/client
  → Postgres              RLS, grants, constraints, trusted functions
```

Key decisions, each recorded as an ADR:

- **The database is the security boundary.** Every table has RLS and explicit grants; sensitive writes go through a public function wrapping a locked-down private one (ADR-029), and every function a client can call is pinned in [`function_privileges.test.sql`](supabase/tests/database/function_privileges.test.sql).
- **Money is computed on the server.** The cart and checkout are priced by Postgres; placing an order is idempotent, so a retry never places a duplicate (ADR-037, ADR-038).
- **One pagination contract.** Keyset cursors, fast at any depth, with no skipped or repeated rows (ADR-030).
- **One listing function for categories and search,** with a lexicon for typo correction (ADR-034); filters and counts follow what is applied (ADR-049).
- **Account-only writes.** Guests browse freely; adding to the wishlist or cart asks them to sign in, then finishes the action (ADR-046, ADR-050).
- **Native navigation.** A stack inside each tab keeps the tab bar while browsing; full-screen content is a native modal route (ADR-047, ADR-048, ADR-051).

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SECURITY.md](docs/SECURITY.md), [docs/DATABASE.md](docs/DATABASE.md).

## Tech stack

| Area           | Choice                                                                             |
| -------------- | ---------------------------------------------------------------------------------- |
| App            | Expo SDK 58, React Native 0.88 (New Architecture), React 19.3, TypeScript (strict) |
| Navigation     | Expo Router 58: native stack, native tabs, `Stack.Protected` guards                |
| Backend        | Supabase: Postgres with Row Level Security, Auth, Storage                          |
| Server state   | TanStack Query v5                                                                  |
| Validation     | Zod v4, on every server response and route parameter                               |
| Forms          | react-hook-form with Zod                                                           |
| Lists, motion  | FlashList 2, Reanimated 4, Gesture Handler 3                                       |
| Images, icons  | expo-image, expo-symbols                                                           |
| Device storage | expo-secure-store (session), expo-sqlite key-value store (preferences)             |
| Tests          | Jest 30, jest-expo, React Native Testing Library v14, pgTAP                        |
| Tooling        | pnpm, ESLint (flat config with custom rules), Prettier, GitHub Actions             |

## Project structure

```text
src/
  app/            routes: (auth) modal, (recovery), shop (tabs and screens above them), vendor
  features/       auth, catalog, cart, checkout, orders, wishlist, addresses, account,
                  notifications, vendor: each with screens, components, hooks, services, schemas
  components/     ui (design-system primitives), form (form fields), shared (cross-feature pieces)
  lib/            supabase, api, errors, query, forms, storage, time, logger
  config/         validated env, app constants, routes
  i18n/           every user-visible string, and formatting for money, dates and counts
  theme/          design tokens and theming
supabase/         migrations, pgTAP tests, email templates, config.toml, seed.sql
scripts/          seed catalog, brand assets and email template generators
docs/             ARCHITECTURE, DATABASE, SECURITY, DECISIONS
```

## Getting started

### Prerequisites

- Node.js 22 (see `.node-version`) and pnpm 12 (`corepack enable` or `npm i -g pnpm`)
- iOS: macOS with Xcode and a simulator, or a device; Android: an emulator or a device
- A Supabase project (hosted) to run the app against
- Docker Desktop, only for local database work and the database tests

### Install

```bash
pnpm install
```

The pnpm version is pinned in `package.json` (`packageManager`). Dependency install scripts are blocked unless approved in `pnpm-workspace.yaml` (`allowBuilds`). If a native library fails to resolve under pnpm's isolated layout, set `nodeLinker: hoisted` in `pnpm-workspace.yaml` and reinstall.

If `pnpm supabase --version` reports _"No matching Supabase CLI binary package found"_, the platform binary (an optional dependency) failed to download. Re-run `pnpm install` with a stable connection.

### Environment

```bash
cp .env.example .env.local
```

Fill in from **Supabase Dashboard → Project Settings → API Keys**:

| Variable                               | Value                                        |
| -------------------------------------- | -------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`             | `https://<project-ref>.supabase.co`          |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the **publishable** key (`sb_publishable_…`) |

`EXPO_PUBLIC_*` values are embedded in the app bundle and readable by anyone with the app; they are not secrets. **Never** use the secret or `service_role` key: the app refuses to start if you do. `.env*` files (except `.env.example`) are git-ignored.

Restart with `pnpm start --clear` after changing env values.

### Supabase setup (hosted project)

1. **Apply the database migrations:**
   ```bash
   pnpm supabase login
   pnpm supabase link --project-ref <project-ref>
   pnpm supabase db push --remote --dry-run   # preview
   pnpm supabase db push --remote             # apply
   pnpm supabase migration list --remote      # confirm
   ```
2. **Authentication → Sign In / Providers → Email**: keep _Enable email provider_ and _Confirm email_ **on**. Set _Email OTP Length_ to **6** and _Email OTP Expiration_ to **900** seconds (15 minutes). Both must equal `src/config/otp.json`, which the app, `supabase/config.toml` and the email templates all follow.
3. **Authentication → Emails → Templates**: the app asks users to _type a code_, so the templates must contain `{{ .Token }}`:
   - _Confirm signup_: use `supabase/templates/confirmation.html`
   - _Reset password_: use `supabase/templates/recovery.html`

   With Supabase's default link-based templates, users receive links instead of codes and **cannot complete verification or password reset in the app**. Re-paste both templates whenever `pnpm email:build` changes them.

4. **Authentication → Policies / Password**: minimum length **8**, require **letters and digits** (matches client validation). Turn **on** the setting that requires the current password to update a password, and turn **off** "Secure password change" (the 24-hour reauthentication), matching `supabase/config.toml` (`require_current_password = true`, `secure_password_change = false`; ADR-042).
5. **Email delivery**: the built-in sender is limited to 2 emails per hour for the whole project. Configure custom SMTP (Authentication → Emails → SMTP) before real users sign up, then review **Authentication → Rate Limits**. The app's 60-second resend cooldown mirrors Supabase's per-user email interval.
6. **Account deletion** (ADR-043): after the migrations, check once in the SQL editor that `postgres` may delete from `auth.users` (`select has_table_privilege('postgres', 'auth.users', 'delete')` returns `true`); `delete_account` runs as that role.

### Run

```bash
pnpm start        # then press i (iOS) or a (Android), or scan the QR code
pnpm ios          # start and open the iOS simulator
pnpm android      # start and open the Android emulator
```

For performance checks or screen recordings, use a release build: `pnpm expo run:ios --device --configuration Release`.

## Database

### Migrations

- Migrations live in `supabase/migrations/` and are the only way the schema changes.
- New migration: `pnpm supabase migration new <name>`; then `pnpm db:reset` locally, `pnpm test:db`, `pnpm db:types`, and commit the regenerated types.
- Deploy: `pnpm supabase db push --remote`.
- Never edit a migration that has already been applied to a shared environment.

See [docs/DATABASE.md](docs/DATABASE.md).

### Local Supabase (optional, Docker required)

```bash
pnpm db:start        # starts Postgres, Auth and the rest; applies migrations and the seed
pnpm supabase status # prints the local URL, publishable key and the local mail inbox URL
pnpm db:reset        # re-apply migrations from scratch
pnpm db:types        # regenerate src/lib/supabase/database.types.ts (commit it)
pnpm db:types:check  # fail if the committed types drift from the migrations
```

Point `.env.local` at the local URL and key to develop against it. Verification and reset codes appear in the local mail inbox shown by `supabase status`. On a physical device, replace `127.0.0.1` with your machine's LAN IP.

### Seeding a staging project

The demo catalog (`supabase/seed.sql` and the seed images) may be loaded into a **staging or demo** Supabase project, **never production**: it creates nine vendor accounts and stores that do not exist, and its prices only resemble the market (ADR-045).

Every command below names the project explicitly with `--remote=$STAGING_REF`, so the project this checkout happens to be linked to never decides where data goes. Commands that reach the database may ask for the staging database password (or take `--password`).

1. **Prove the migrations locally first.** With Docker running:

   ```bash
   pnpm db:reset && pnpm test:db && pnpm db:types:check
   ```

   Stop here if any of them fails.

2. **Build the seed files** (local only): `pnpm seed:build` (no diff expected) and `pnpm seed:images` (needs Google Chrome or `CHROME_PATH`; writes `supabase/seed-assets/`).

3. **Name the staging project and check it** (read-only):

   ```bash
   export STAGING_REF=<staging-project-ref>
   pnpm supabase projects list                          # confirm STAGING_REF is staging, not production
   pnpm supabase migration list --remote=$STAGING_REF   # local files against the staging history; changes nothing
   ```

   Then, in the staging project's SQL editor, `select has_table_privilege('postgres', 'auth.users', 'insert')` must return `true`: the seed creates the vendor accounts in `auth.users`.

4. **Apply the migrations and load the seed:**

   ```bash
   pnpm supabase db push --remote=$STAGING_REF --dry-run       # prints the migrations it would apply
   pnpm supabase db push --remote=$STAGING_REF --include-seed  # applies pending migrations, then runs supabase/seed.sql
   ```

   The seed only inserts (`on conflict do nothing`), so running it again adds nothing and never updates existing rows. To replace the catalog on staging, `pnpm supabase db reset --remote=$STAGING_REF` resets the database to the current migrations and runs the seed; treat it as deleting **all** staging data, and never point it at anything but staging.

5. **Upload the seed images:**

   ```bash
   pnpm supabase seed buckets --remote=$STAGING_REF
   ```

6. **Verify** (read-only):

   ```bash
   pnpm supabase db query --remote=$STAGING_REF --read-only \
     "select (select count(*) from public.products) as products, (select count(*) from public.products where is_listed) as listed, (select count(*) from public.product_images) as images, (select count(*) from public.stores) as stores"
   pnpm supabase storage ls --remote=$STAGING_REF --recursive ss:///product-images/seed/phone-1
   curl -sI https://$STAGING_REF.supabase.co/storage/v1/object/public/product-images/seed/phone-1/640.webp
   ```

   Expect 737 products, 724 listed, 1389 images and 9 stores ([docs/DATABASE.md → Seed data](docs/DATABASE.md#seed-data)), three `.webp` objects, and `HTTP/2 200` with `content-type: image/webp`.

## Testing and quality

```bash
pnpm check         # typecheck, lint (including architecture boundaries) and Jest
pnpm format:check  # Prettier
pnpm test:db       # pgTAP security and behaviour tests against local Supabase (Docker)
pnpm ci:local      # every CI step, on a freshly reset local database (wipes local data)
pnpm test:watch
```

Continuous integration (`.github/workflows/ci.yml`) runs on pull requests and pushes to `main`:

- **App**: `pnpm check` and `pnpm format:check`.
- **Database**: a fresh local Postgres with every migration, the pgTAP tests, and a check that `src/lib/supabase/database.types.ts` matches the schema.

## Brand assets and emails

The logo, app icons and splash images are generated from one definition:

```bash
pnpm brand:build   # writes assets/brand/*.svg and every platform PNG (requires Google Chrome)
```

Auth emails (verification and password-reset codes) are generated the same way:

```bash
pnpm email:build   # writes supabase/templates/confirmation.html and recovery.html
```

Edit `scripts/brand/build-brand-assets.mjs` and `scripts/brand/build-email-templates.mjs`, never the generated files.

## Troubleshooting

| Symptom                                                   | Fix                                                                                                                                       |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Red screen: _Invalid app configuration_                   | `.env.local` missing or incomplete. Copy `.env.example`, fill the values, `pnpm start --clear`.                                           |
| _A Supabase secret/service_role key was supplied_         | You used the wrong key. Use the publishable key, and rotate the exposed secret key.                                                       |
| Sign-up works but no code arrives                         | Email template still link-based (Supabase setup step 3), or the built-in email rate limit was hit; configure SMTP.                        |
| _"We're finishing setting up your account"_ after sign-in | The user has no `profiles` row: migrations weren't applied before the user signed up. Apply them; insert a profile row for earlier users. |
| Code rejected as invalid or expired                       | Codes expire after 15 minutes and are single-use. Use _Resend code_ once its cooldown ends.                                               |
| Listing counts or filters missing                         | A recent migration isn't applied yet: run `pnpm supabase migration list --remote` and push pending migrations.                            |
| Stale env values or odd bundling                          | `pnpm start --clear`.                                                                                                                     |
| Dependency mismatch warnings                              | `pnpm expo install --check` or `pnpm dlx expo-doctor`.                                                                                    |

## Feedback

This project exists to learn, so critique is the most useful contribution. If you find a bug, a security gap or a design you would do differently, please open an issue with the file and line, what you expected and why.

## License

See [LICENSE](LICENSE).
