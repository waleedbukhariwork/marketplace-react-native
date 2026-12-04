# Architecture Decision Records

Append new decisions at the end. Don't rewrite history: supersede an entry with a new one.

---

## ADR-001: Routes in `src/app`, features in `src/features`

- **Context.** The template had routes in a root `app/` with loose `components/` and `constants/`. The repository's AGENTS.md (Expo guidance) specifies `src/app`.
- **Decision.** All source under `src/`; routes in `src/app` as thin re-exports of feature screens; `@/*` → `./src/*`.
- **Reason.** Expo Router supports `src/app` natively. Keeping route files thin stops business logic from becoming coupled to URLs and keeps tests out of the route tree.
- **Alternatives.** Root `app/` + `src/` (the original brief's sketch): splits source across two roots for no benefit.
- **Trade-offs.** One extra indirection per screen (route file → screen component).

## ADR-002: Role areas as URL segments (`/customer`, `/vendor`), not route groups

- **Context.** `(customer)/index.tsx` and `(vendor)/index.tsx` would both resolve to `/`.
- **Decision.** `src/app/customer/` and `src/app/vendor/` are real segments; `(auth)` stays a group.
- **Reason.** Unambiguous paths, clean deep links, and guards that redirect deterministically.
- **Alternatives.** Groups with distinct leaf names (`(customer)/home`); workable but leaves both roles' paths in one flat namespace.
- **Trade-offs.** Role name is visible in URLs (harmless; authorization is server-side).

## ADR-003: One derived `AppRoute` drives `Stack.Protected` guards and the index redirect

- **Context.** Auth routing must avoid flicker, redirect loops, and must handle "signed in but profile not ready".
- **Decision.** `resolveAppRoute` (pure, unit-tested) produces a single value; each area's guard is `route === area`; `index` redirects to `APP_ROUTE_HREF[route]`; the splash screen stays up while `loading`.
- **Reason.** Guards and redirect cannot disagree, so loops are impossible. SDK 58's `Stack.Protected` removes history for screens whose guard turns false.
- **Alternatives.** Imperative `router.replace` in effects (race-prone); per-layout `<Redirect>` checks (logic duplicated across layouts).
- **Trade-offs.** Adding an area requires touching the resolver, layout and href map (documented in AGENTS.md).

## ADR-004: Session storage in SecureStore with chunking (no AES/AsyncStorage)

- **Context.** Supabase docs offer AsyncStorage, the expo-sqlite `localStorage` polyfill (both unencrypted), or a `LargeSecureStore` that AES-encrypts into AsyncStorage (adds `aes-js` + `react-native-get-random-values` + AsyncStorage). iOS has historically rejected SecureStore values above ~2 KB; sessions exceed that.
- **Decision.** Store the session directly in SecureStore, split into ≤ 600-character chunks with a count key; treat missing/corrupt chunks as no session.
- **Reason.** Tokens stay in hardware-backed storage with one dependency (`expo-secure-store`) and ~60 lines of tested code.
- **Alternatives.** Plain AsyncStorage/SQLite (refresh tokens unencrypted at rest); LargeSecureStore (3 extra deps, unmaintained crypto library).
- **Trade-offs.** Several Keychain operations per write (negligible at token-refresh frequency); custom code to maintain.

## ADR-005: Email verification and password reset by numeric code, not deep link

- **Context.** Link-based flows need deep-link handling, redirect URL allow-listing per environment (Expo Go `exp://`, dev builds, production scheme), and token parsing from URL fragments.
- **Decision.** Email templates include `{{ .Token }}`; the app calls `verifyOtp` with `type: 'email'` or `'recovery'`.
- **Reason.** Works identically in Expo Go, dev builds and production; no tokens in URLs; simpler and testable.
- **Alternatives.** Magic links / PKCE deep links: better one-tap UX, more moving parts.
- **Trade-offs.** Users type a 6-digit code. Hosted email templates must be changed manually (README step 3).

## ADR-006: Profiles created by a sanitising `security definer` trigger

- **Context.** Profile creation must be atomic with sign-up and impossible for clients to forge.
- **Decision.** `private.handle_new_user()` after insert on `auth.users`; metadata sanitised (unknown `account_type` → `customer`); no client INSERT grant or policy.
- **Reason.** Supabase-recommended pattern, hardened: never raises on bad metadata (which would block sign-up), never trusts role input.
- **Alternatives.** Client inserts its profile after sign-up (forgeable, non-atomic); Auth Hook / Edge Function (more infrastructure).
- **Trade-offs.** Users created before the migration need a one-off backfill.

## ADR-007: Column-level grants in addition to RLS

- **Context.** RLS policies control rows, not columns; a policy allowing "update own profile" would also allow `account_type` changes.
- **Decision.** `revoke all`, then grant only specific columns for `insert`/`update`.
- **Reason.** Defence in depth: privileged columns are protected even if a later policy is written too broadly. Also neutralises Supabase's default broad grants on new tables.
- **Alternatives.** `before update` triggers rejecting changes; workable but easier to forget and harder to audit.
- **Trade-offs.** Every new client-writable column requires a grant change in a migration.

## ADR-008: Email not duplicated into `profiles`

- **Decision.** Read email from the auth session/`auth.users` only.
- **Reason.** Avoids a sync trigger for email changes and an extra copy of PII.
- **Trade-offs.** Future server-side joins needing email must read `auth.users` in trusted code.

## ADR-009: One store per vendor, starting `pending`

- **Decision.** `unique (owner_id)`; `status` defaults to `pending`, client-unwritable.
- **Reason.** Matches the current product scope and prepares for moderation without building it.
- **Trade-offs.** Multi-store vendors would need a migration dropping the constraint.

## ADR-010: TanStack Query for server state; no Zustand yet

- **Decision.** Session in React context; server data via TanStack Query; Zustand not installed.
- **Reason.** No shared client-only state exists yet. Installing a store "for later" invites using it as a server cache.
- **Trade-offs.** When a cart draft or similar arrives, add Zustand (and a new ADR).

## ADR-011: Typed `AppError` with user-safe messages

- **Decision.** Services throw `AppError` via `toAppError`; UI displays only `userMessage`; `logger` exposes a reporter seam for Sentry.
- **Reason.** Consistent UX, no backend detail leakage, one place to add monitoring.
- **Alternatives.** Per-screen error parsing (inconsistent, leak-prone).

## ADR-012: Fetch-based HTTP client for external APIs; no Axios

- **Decision.** `createHttpClient` over native `fetch` with timeout/cancellation, status mapping and optional Zod response validation.
- **Reason.** Fetch is built in; the wrapper is ~150 lines and fully unit-tested. Supabase keeps its own client.
- **Trade-offs.** No interceptors/retry framework; add only when a concrete need appears.

## ADR-013: System fonts and StyleSheet + tokens (no UI kit, no NativeWind)

- **Decision.** Platform system fonts; `StyleSheet` with design tokens; `expo-symbols` icons.
- **Reason.** Native look and Dynamic Type for free, no font-loading delay, no extra styling runtime.
- **Trade-offs.** Brand typography would require adding `expo-font` loading (and a splash gate) later.

## ADR-014: Tooling: Jest 30 + jest-expo, RNTL v14, ESLint flat config + Prettier, Supabase CLI as dev dependency

- **Decision.** Versions installed with `pnpm expo install` for SDK 58 compatibility; Supabase CLI pinned in `devDependencies` and run via `pnpm supabase`.
- **Reason.** SDK 58 requires Jest 30 and RNTL ≥ 14 for `expo-router/testing-library`. Pinning the CLI keeps migrations reproducible across machines.
- **Trade-offs.** RNTL v14 APIs are async (`await render`), unlike most online examples.

## ADR-015: Centralized building blocks for cross-cutting concerns

- **Context.** Error handling, form setup, API calls, loading/error UI, routes, query keys and constants were starting to repeat per screen.
- **Decision.** Each concern has exactly one implementation (table in AGENTS.md): `appConfig`, `routes`, `queryKeys`, `copy` (ADR-020), `toAppError`/`getErrorMessage`, `throwIfError`/`unwrap`, `useZodForm`, `components/form` presets, `InlineMessage`, `ErrorState`, `QueryStateView`, `Column`. Unexpected-error logging moved from per-hook callbacks into the query client's caches.
- **Reason.** One place to change behaviour, consistent UX and security handling, and new features start from tested parts.
- **Trade-offs.** Slightly more indirection; contributors must learn the building blocks (documented in AGENTS.md).

## ADR-016: pnpm 12 as package manager

- **Context.** Owner preference; stricter dependency isolation and deny-by-default install scripts improve supply-chain security.
- **Decision.** pnpm pinned via `packageManager`; settings in `pnpm-workspace.yaml`; default isolated `node_modules` (supported by Expo since SDK 54); `allowBuilds` lists every dependency build script explicitly (currently only `@parcel/watcher`, denied). Jest uses Expo's documented pnpm `transformIgnorePatterns`.
- **Alternatives.** npm (previous); `nodeLinker: hoisted` (documented fallback if a native library breaks under isolation).
- **Trade-offs.** Some React Native libraries assume hoisting; such failures are fixed by the fallback, not by ad-hoc workarounds.

## ADR-017: shadcn/ui: not applicable to React Native (decision pending)

- **Context.** shadcn/ui is built on React DOM, Radix UI and Tailwind CSS; it cannot render in React Native. The React Native counterpart following the same copy-into-your-repo model is React Native Reusables, which requires NativeWind (Tailwind for React Native).
- **Status.** Awaiting the owner's choice between keeping the in-repo token-based primitives (already owned code, as in shadcn's model) and adopting React Native Reusables + NativeWind. If adopted, NativeWind and Reusables compatibility with SDK 58 / React Native 0.88 / Reanimated 4 must be verified first, and ADR-013 is superseded.

## ADR-018: Layering enforced by ESLint

- **Context.** The layering rules were documentation only; nothing stopped a screen importing the Supabase client.
- **Decision.** `@typescript-eslint/no-restricted-imports` (already available through `eslint-config-expo`, so no new dependency) with one block per layer in `eslint.config.js`. Type-only `@supabase/*` imports stay allowed. Tests and `src/test-utils` are exempt.
- **Reason.** Turns the hard rule into a build failure; verified with deliberate violations across UI, hooks, services, lib and foundations.
- **Trade-offs.** New directories need a glob in the config, or they are unconstrained. Relative imports within a feature are expected (`../services`); importing another feature's services through `@/features/*/services` is blocked.

## ADR-019: External API responses are `unknown` unless validated

- **Context.** `request<T>()` without a schema returned an unchecked `T`.
- **Decision.** Overloads on `HttpClient`: with `schema` the result is the schema's output type; without one it is `unknown`. A type-level test (`@ts-expect-error`) fails the typecheck if this regresses.
- **Trade-offs.** Callers must write a schema for every typed response, which is the point.

## ADR-020: One copy catalog, RTL-safe layout

- **Context.** Copy was spread across screens, schemas and error mapping, and layout used physical `left`/`right`.
- **Decision.** `src/i18n/en.ts` holds every user-visible string, typed as `Messages`; `copy` is resolved once at startup; `formatMessage` interpolates `{placeholders}`. Logical `start`/`end` styles only.
- **Reason.** Centralizes copy now (one place to edit) and makes adding Urdu or other languages a data change rather than a refactor.
- **Alternatives.** i18next / react-intl: worth adopting when plurals, number/date formatting or runtime language switching are needed. `copy` stays the single access point, so swapping the engine doesn't touch screens.
- **Trade-offs.** No locale detection or plural rules yet.

## ADR-021: Offline-aware data layer

- **Decision.** `@react-native-community/netinfo` (12.0.1, SDK 58's bundled version, included in Expo Go) feeds TanStack's `onlineManager`; queries pause offline; mutations fail fast (`networkMode: 'always'`); global `OfflineBanner`.
- **Reason.** Paused queries resume automatically; never replaying a write the user believes failed avoids duplicate orders and stale auth actions.

## ADR-022: Continuous integration and generated database types

- **Decision.** GitHub Actions (`.github/workflows/ci.yml`): app job (`pnpm check`, `pnpm format:check`); database job (`supabase db start`, `pnpm test:db`, `pnpm db:types:check`). Types are generated with `supabase gen types --lang typescript --schema public`; the check uses `git status` so a missing or untracked file also fails. Node version is pinned in `.node-version`; pnpm comes from `packageManager`.
- **Trade-offs.** The database job needs Docker (available on `ubuntu-latest`) and takes a few minutes.

## ADR-023: One import/export standard, compiler- and lint-enforced

- **Context.** Import styles had started to vary (deep imports past index files, `export *` barrels, mixed type-import styles, inconsistent ordering), and nothing detected cycles or undeclared packages.
- **Decision.** `verbatimModuleSyntax` in tsconfig (Expo's `module: preserve` supports it). ESLint enforces: named exports only (default exports only in `src/app`), explicit index exports, `@/` across modules with relative paths only inside a module and at most one level up, imports through public index files, `consistent-type-imports`, fixed `import/order`, `no-cycle`, `no-duplicates`, `no-extraneous-dependencies`, allow-listed side-effect imports, no dynamic `import()`/`require`, and `process.env` only in `src/config/env.ts`. `eslint-import-resolver-typescript` (3.10.1, already a transitive dependency) is a direct dev dependency so the `@/` alias resolves for cycle detection under pnpm's isolated layout.
- **Reason.** One predictable shape for every file, safer public APIs, early detection of cycles and supply-chain mistakes, and one audited place for configuration access. Verified with deliberate violations: every rule fired.
- **Trade-offs.** `import/no-cycle` adds lint time as the codebase grows; keep `ignoreExternal`.

## ADR-024: Electra brand mark and generated platform assets

- **Decision.** The mark is a monoline "E" whose middle stroke ends in a power-on LED node: the letter, electronics and connection in one shape. The dark variant uses a blue-to-cyan gradient with a glowing node on an aurora background; the light variant is ink with a brand-blue node. `scripts/brand/build-brand-assets.mjs` writes the SVG sources (`assets/brand`) and renders every PNG at exact size with headless Chrome (no new dependencies): a full-bleed iOS icon without alpha, Android adaptive foreground/background/monochrome within the 66% safe zone, light and dark splash images matching the app backgrounds, favicon, and @1x/@2x/@3x in-app marks.
- **Reason.** One definition drives every surface, so the brand stays consistent and is easy to revise.
- **Trade-offs.** Regeneration needs Chrome (`CHROME_PATH` to override). Splash background colors in `app.json` duplicate the theme tokens because JSON can't import them; keep them in sync.

## ADR-025: Opaque native headers

- **Context.** On iOS 26 (Liquid Glass) native-stack headers default to transparent, so content rendered under the back button.
- **Decision.** `useStackScreenOptions` sets `headerTransparent: false` with the theme background for every stack that shows a header.
- **Trade-offs.** No glass blur behind auth headers, which carry only a back button.

## ADR-026: Branded, code-only auth emails generated from one layout

- **Decision.** `scripts/brand/build-email-templates.mjs` renders both Supabase auth emails (verification, password reset) from one table-based, inline-styled layout with a light and a dark (`prefers-color-scheme`) version. The logo is drawn in HTML/CSS rather than as an image, so it appears even when clients block or strip images. Emails contain the one-time code (`{{ .Token }}`) and no links; the build fails if a template loses the code or gains a link or image.
- **Reason.** Link scanners and provider click-tracking break auth links (Supabase docs); codes avoid both. One layout keeps the two emails consistent.
- **Trade-offs.** Colors mirror the theme tokens by hand, because email HTML can't import app code. Hosted templates are pasted into the dashboard manually.

## ADR-027: One-time-code entry, resend cooldown and a three-step, confined password reset

- **Context.** Codes were typed into a free-text field (`maxLength` 10 cut pasted `"482 915"` before validation), resend had no cooldown, and reset asked for the code and new password on one screen. Recovery was flagged only while the request was in flight, so an app killed between `verifyOtp` and `updateUser` restarted straight into the app with a recovery session and no new password. The code expiry was written in three places.
- **Decision.**
  - **Code input:** `OtpInput` is one transparent `TextInput` laid over N cells. AutoFill, paste and screen readers see one field; a tap on any cell lands on it. The native `maxLength` is generous and `sanitizeCode` reduces input to N digits. Auto-submit fires on the transition to N digits and goes through `useSingleFlight`.
  - **Resend:** cooldown windows (`startedAt`, `endsAt`) per `purpose:email` in an in-memory store, rendered by `useCountdown`, which reads the wall clock. 60 s normally, 5 min after a 429.
  - **Reset:** a `recovery` phase in `AuthProvider` maps to its own `recovery` route area containing only `/new-password`. The phase changes in the same reducer update as the session (`PASSWORD_RECOVERY` event). A SecureStore marker written before `verifyOtp` detects an unfinished reset on cold start, which is signed out. Fixable update errors stay on step 3; authentication errors discard the session; success signs out other sessions.
  - **Single source:** `src/config/otp.json` feeds `appConfig.auth` and the email generator. A Jest test checks `supabase/config.toml` and the generated templates.
- **Alternatives.** N separate inputs: focus juggling, broken AutoFill and paste, Android `onKeyPress` covers only the soft keyboard. Step 3 inside `(auth)` behind a screen-level check: enforcement in UI code instead of the guard. JWT `amr` for cold-start detection: a recovery session records `otp` (verified locally), the same as any code sign-in, and keeps it after the reset, so it identifies neither recovery nor its outcome. Cooldowns in the query cache: cleared on sign-out (exactly when a reset is abandoned). Cooldowns in SecureStore: writes email addresses to disk for no security gain, since the server enforces the real limit. Signing out on every `updateUser` failure: forces a new email for a typo.
- **Trade-offs.** Cells can't be edited individually (backspace edits from the end, as native code fields do). Cooldowns reset on app restart; the server's limits still apply and a 429 resyncs. A crash between a successful update and clearing the marker signs the user out once on the next launch (the safe direction). Android `email-otp` AutoFill depends on the device's autofill service.

## ADR-028: Sign-up tells a verified email that it already has an account

- **Context.** Supabase answers sign-up for a verified email with `user_already_exists` and sends nothing; a registered but unverified email gets a fresh code (both verified locally on GoTrue v2.199.0). Hiding duplicates left a returning user waiting for a code that never came.
- **Decision.** Owner decision: show "An account with this email already exists" with _Sign in_ and _Reset password_, opening those screens with the email prefilled. Unverified duplicates continue to code entry as before.
- **Alternatives.** Same "check your email" screen for everyone (no disclosure, but a dead end for returning users); emailing the existing owner via a Send Email hook (no disclosure, better UX, needs an Edge Function).
- **Trade-offs.** Registered emails can be discovered through sign-up, limited by Supabase's per-IP sign-up rate limit. Reset and resend still do not disclose. Revisit with CAPTCHA or the Send Email hook alternative.

## ADR-029: Trusted write functions: public invoker wrapper, private definer

- **Context.** Cart pricing, order placement, cancellation and reviews must run trusted SQL that buyers call. PostgREST exposes only `public`, and the existing rule keeps `security definer` functions in `private` with `execute` revoked from client roles.
- **Decision.** Owner decision (2026-12-02). Each such operation is a thin `security invoker` function in `public` that calls a `security definer` function in `private` (`set search_path = ''`, fully-qualified names). `authenticated` receives `usage` on schema `private` and `execute` on exactly those functions; everything else in `private` stays non-executable. `private` remains absent from `api.schemas`, so nothing in it is reachable over HTTP directly. A pgTAP test (`function_privileges.test.sql`) pins the full list of functions each client role can execute, and checks that no `private` function is executable through `public`, no definer function lives in `public`, and every definer function sets an empty `search_path`.
- **Alternatives.** Definer functions in `public` (callable directly, easy to expose by accident); Edge Functions with a secret key (more infrastructure, extra network hop, a second place for business rules).
- **Trade-offs.** `authenticated` has `usage` on `private`; safety rests on per-function grants, which the pinning test guards.
- **Extension (catalog, 2026-12-02).** `anon` also has `usage` on `private`, with `execute` only on three helpers that public invoker functions call (the pure `encode_page_cursor` and `decode_page_cursor`, and `product_card`, which reads the brand and image under the caller's rights).
- **Extension (cart, 2026-12-02).** Plus `price_cart` and `validate_cart_lines` (invoker; RLS applies inside them) for the cart functions (ADR-037). Superseded in part by ADR-050: `validate_cart_lines` is dropped and `anon` can no longer execute `price_cart`.
- **Extension (search, 2026-12-02).** Plus `search_tsquery` (pure) and `search_query_tokens`, a definer function that reads the private search lexicon (ADR-034).
- **Extension (checkout, 2026-12-02).** `authenticated` (not `anon`) may execute `private.place_order`, the definer behind `public.place_order` (ADR-038). `private.new_order_number`, `private.reject_order_history_change` and the address triggers stay non-executable. The only additions for client roles are `place_order` (public and private), `checkout_quote` and `get_checkout`, all for `authenticated`.
- **Extension (account deletion, 2026-12-03).** `authenticated` (not `anon`) may execute `public.delete_account` and `private.delete_account`, its definer (ADR-043). The new trigger function `private.detach_checkout` stays non-executable.

## ADR-030: One pagination contract

- **Context.** Catalog, search, reviews, wishlist and order history all page through server data. Per-screen paging code drifts: different cursors, duplicate rows, inconsistent loading and error footers.
- **Decision.** One contract end to end (ARCHITECTURE.md → Pagination). Every paginated endpoint is a `public` RPC taking `p_cursor` and `p_limit` and returning `{ items, next_cursor }`, ordered by a unique keyset with an opaque cursor; the server clamps the limit and raises `EL100` for a cursor it can no longer honour. Services parse it with `pageSchema`; hooks use `usePaginatedQuery` (the only pagination state machine); screens render `PaginatedList`, which loads the next page as the buyer nears the end. Numbered page navigation is not used in the app.
- **Reason.** Keyset pages stay fast at any depth (verified locally: 0.08 ms vs 86 ms for offset at row 150,000) and do not skip or repeat rows as data changes. That timing assumes a plan that uses the sort's index: a function serving several sorts from one query pins custom plans (`list_products`, DATABASE.md → Plans), because a generic plan scans and sorts every row. Opaque cursors let sort keys change without an app release. One hook and one list give every list the same offline, retry, refresh and end-of-list behaviour.
- **Alternatives.** Offset/limit with page numbers (slow when deep, unstable under inserts); PostgREST range headers on tables (forces composite keyset filters into every service).
- **Trade-offs.** Every paginated read is an RPC; no "jump to page N"; exact totals are not returned (counts come from separate facet queries where a screen needs them).

## ADR-031: Guest browsing, a shared shop area and sign-in as a modal

- **Context.** Buyers abandon when forced to create an account early (Baymard: 18% of abandoners cite it). The app sent signed-out users to `/welcome` and kept one exclusive area per role, so signing in rebuilt the whole navigator.
- **Decision.** Approved by the owner on 2026-12-02. Signed-out users are `guest` and land in the shop. `resolveAppRoute` gains `resolving` (signed in, role unknown), and the shop plus the `(auth)` modal are enabled for `guest | resolving | customer`, so sign-in and sign-out keep the buyer's screen. `useAuthModal` closes the modal once signed in; `useRequireAccount` + an in-memory, typed, 15-minute account intent returns the buyer to the account-only screen they were heading to. The shop uses native tabs (`expo-router/native-tabs`): Home, Categories, Cart, Account. `/welcome` is removed; its actions moved to the Account tab.
- **Alternatives.** Keep a sign-in wall (simplest, worst conversion); auth as a guarded root area (signing in replaces the modal with the index redirect and loses the buyer's place, verified in Expo Router 58.0.33's guard source); JS tabs (`expo-router/js-tabs`, the fallback if native tabs misbehave under guards).
- **Trade-offs.** Two shared states (`resolving`, the modal closing itself) instead of one area per route; a vendor signing in sees the shop for the moment the role takes to load, then moves to the vendor area. Route guards, the modal and intent resume are covered by Jest router and component tests; behaviour on a device is not yet verified.

## ADR-032: Catalog read model, typed specs and pre-rendered images

- **Context.** The catalog must be public, fast at every page depth, filterable by electronics specs, and safe: no client writes, no inventory leakage, cheap on Pakistani mobile data.
- **Decision.** Approved by the owner on 2026-12-02.
  - **One listing decision.** `products.is_listed` is derived by `security definer` triggers from status, publication, deletion, price, store status, category chain and brand. Policies reduce to `using (is_listed)` with partial indexes per sort; child tables check the product is visible. Categories carry the same kind of derived flag, `chain_active`, so a child of an inactive category is hidden by a one-column policy.
  - **Per-store listings.** A product row belongs to one store, as on regional marketplaces; the same model from several stores is several listings.
  - **Price and stock on variants.** The product carries its best variant's offer (in stock first, then cheapest) for listing and sorting, computed from the variants by the product's own trigger on every write, so no write path can list a product without a buyable variant; stock is exposed only as an availability band and the purchasable cap (`least(max_per_order, stock_on_hand)`, so exact below the per-order limit of at most 10: any working cap reveals that much).
  - **Typed specs.** Attribute definitions with a data type and unit, category templates inherited by descendants, and typed values (several per attribute). Filters and facets read the same rows; values are matched as text, number or boolean without dynamic SQL.
  - **Images.** Three WebP widths (320/640/1280) are produced once per image and stored at `<key>/<width>.webp`; the app's `RemoteImage` gives `expo-image` all three and it picks the best fit. Supabase image transformations are not used (Pro plan only, billed per origin image, off locally).
  - **Seed.** Generated SQL from a hand-written catalog (real models, illustrative prices, invented stores), deterministic and idempotent; images from hand-picked free-licence stock photos (SHA-256 pinned, owner-reviewed) or generated placeholders. Local only.
- **Alternatives.** RLS joining stores and categories on every row (slower, harder to audit); JSONB specs (no typed filters, no facet counts without parsing); one table per category (does not scale); image transformations (cost, plan dependency); scraped or brand photos (licensing).
- **Trade-offs.** Derived columns depend on triggers firing (every write path goes through them, including the seed); three renditions per image in Storage; rating aggregates are seeded directly until reviews exist to derive them (`sold_count` grows with every placed order, ADR-038).
- **Grants and locking.** `products` is granted to client roles column by column, so a new column starts private. A product insert or a change of its store, category or brand share-locks those rows with `nowait` before deriving `is_listed`, so a concurrent suspension or deactivation cannot miss it; a conflict fails the product write with `40001` instead of waiting, because waiting while holding the product row could deadlock with the status change's re-derivation. A category change re-derives only its own products; descendants are reached through the chain propagation instead of once per level.

## ADR-033: Server-computed delivery estimates, variant selection in the route

- **Context.** The product page must show a delivery date, fee and COD availability for the buyer's city (Baymard: show a date, not a speed), and let buyers pick variants (memory, colour) where some combinations are out of stock or not sold. The numbers must match what checkout later charges, and a chosen variant must survive back navigation, sharing and deep links.
- **Decision.** Approved by the owner on 2026-12-02.
  - **Delivery.** `delivery_zones` (fee once per checkout, free-over threshold, business-day range) and `cities` (zone, COD) are public reference tables. `delivery_estimate(city_id)` computes the date window on the server: business days are Monday–Saturday, counted from today in `Asia/Karachi`; holidays are not modelled yet. The app only formats the returned calendar dates (`formatDateRange`). The buyer's city is kept on the device (`buyerCity`, ADR-035) and survives sign-out: it is a location preference, not history; checkout uses the delivery address instead.
  - **Variants.** The selected variant is the route param `?variant=<id>`. A pure module (`variantSelection`) validates it and falls back to the best offer (in stock, then cheapest, then the seller's order) for an unknown, stale or missing id, and derives each option value's state against the other choices: available, out of stock, or not sold in that combination. Unavailable values stay visible (dashed, announced) and, when tapped, select the closest existing variant and say what changed.
- **Alternatives.** Dates computed on the device (drifts from checkout, and from Pakistan time on travellers' phones); a fixed "2–4 days" label (Baymard: weaker than a date); selected variant in component state (lost on back navigation, not shareable); hiding unavailable values (buyers cannot learn that a colour exists in another memory size).
- **Trade-offs.** One extra request per product page once a city is chosen; holidays can make the window optimistic until a holiday table exists.

## ADR-034: Search inside the one listing function, with a lexicon for typo correction

- **Context.** Buyers search by model names ("a56", "rtx 4050"), make typos, and then filter and sort the same way as in categories. A separate search endpoint would duplicate every filter, the pagination contract and the listing UI.
- **Decision.** Approved by the owner on 2026-12-02.
  - **One listing.** `list_products` and `catalog_facets` take `p_query`; search results are `/shop/results?q=` rendered by the same `ProductListing` (toolbar, filter sheet, grid) as category pages. `relevance` is a sort that exists only with a query; it pages by offset, capped at 400 rows, because ranks are not a stable keyset.
  - **Document.** A trigger-maintained `tsvector` with the `simple` configuration and `unaccent` (no stemming, so model names stay intact), weighted title > brand > category > specs.
  - **Typos.** `private.search_words` holds the words of listed products, kept exact by triggers. A `security definer` helper (`search_query_tokens`, executable by client roles: an extension of ADR-029) sanitises the query and replaces unknown alphabetic words with the closest lexicon word by trigram similarity. The app shows "Showing results for … / Search instead for …" from `correct_search_query`, and `p_correct = false` (the `exact=1` param) searches the words as typed.
  - **Suggestions.** `search_suggestions` returns distinct matching titles, the top category as a scoped search and three product cards, debounced at 150 ms in the app. Popular searches are a curated copy list until analytics exist; recent searches stay on the device (`recentSearches`, ADR-035) and are cleared when a session ends.
- **Alternatives.** A separate `search_products` function (duplicated filters and pagination); stemming configurations (break model names); trigram search over titles alone (no field weighting, slower at scale); an external engine (Typesense or Meilisearch; more infrastructure than the catalog needs yet, and the upgrade path if it outgrows Postgres).
- **Trade-offs.** One more client-executable `private` function; the lexicon is maintained on every product write; correction is word-level only (no synonyms, no "did you mean" for model numbers); results deeper than 400 by relevance need a filter or another sort.
- **Tokenising and cost.** Queries are split by the documents' own parser after the same normalisation (`search_text`: lowercase, unaccent, hyphens and slashes to spaces), so "6.1 inch" and "rtx-4050" match what the documents index; tokens are cast to `tsquery` as quoted lexemes instead of passing through `to_tsquery`. The lexicon is maintained per statement (transition tables), applying each word's net change in word order. Relevance ranks the 1,000 most popular filtered matches and suggestions the 200 most popular, so ranking work stays bounded; unscoped facets leave out spec values. Alternatives: a regular expression that mimics the parser (drifts from it), indexing every word variant (bigger documents and lexicon), ranking every match (cost grows with the catalog).

## ADR-035: On-device preferences in expo-sqlite's key-value store

- **Context.** The delivery city, recently viewed products and recent searches were lost whenever the app was killed. The guest cart needs the same persistence.
- **Decision.** Owner approved `expo-sqlite` (2026-12-02). `lib/storage/deviceStore` wraps `expo-sqlite/kv-store` in a dedicated database file (`appConfig.storage.deviceDatabase`) with versioned keys in one list (`deviceKeys`). Reads are synchronous (stores start from the saved value on the first render) and validated with Zod; invalid values are removed. Every storage error falls back to memory and is logged, so a storage fault never breaks a screen. Writes are synchronous and small.
- **One store factory (2026-12-03).** Every client-only store is made by `lib/storage/createStore`: `createDeviceStore(key, schema, initial)` (starts from the validated saved value, saves each change through `deviceStore`) or `createMemoryStore(initial)` for session-only state, both read with `useStore(store, select?)`. Feature modules keep only their rules (caps, de-duplication, clamping); listeners and `useSyncExternalStore` are never written by hand. Several changes at once commit once (`removeGuestLines` after a merge).
- **Shared devices.** Recent searches and recently viewed products are history, so they are cleared when a signed-in session ends (sign-out or an expired session): the root layout passes `clearBrowsingHistory` (catalog) to `useOnSignOut` (auth), so auth never imports catalog. The delivery city stays: it is a coarse location preference. A guest's cart normally leaves the device when it is merged into the account at sign-in; any lines still on the device when a signed-in session ends (the merge failed and never succeeded) are cleared too (`useOnSignOut` → `clearGuestCart`, owner decision 2026-12-03), so they can never join the next account that signs in on the phone. A launch that starts signed out clears nothing.
- **Alternatives.** `@react-native-async-storage/async-storage` (asynchronous only, so a first render without the saved value; one more dependency); MMKV (needs a development build and a native module outside Expo Go).
- **Trade-offs.** Synchronous I/O on the JS thread, acceptable for values of a few kilobytes; any larger data (the guest cart's prices are never stored, only ids and quantities) must stay small or move to async reads.
- **Superseded in part by ADR-050 and ADR-053.** There is no guest cart on the device any more, so a session end clears only browsing history (`useOnSignOut` → `clearBrowsingHistory`), and a launch that starts signed out clears it when the last session ended while the app was closed.

## ADR-036: Wishlist as owner rows with server-set price, and resumable account actions

- **Context.** Buyers save products to watch prices and stock. Guests should be able to tap the heart, sign in and find the product saved, without the app trusting anything about price or ownership.
- **Decision.** Approved by the owner on 2026-12-02.
  - **Data.** `wishlist_items` rows owned by `auth.uid()`, written through a column grant on `product_id` only; a definer trigger sets the saved price, skips duplicates, refuses unlisted products (`EL008`) and enforces 200 per buyer under an advisory lock (`EL007`). Reads: own ids for hearts, and `list_wishlist` (ADR-030 contract), whose items keep a `null` card for withdrawn products.
  - **App.** Optimistic heart (a wrong heart is harmless, unlike a wrong price or stock); one mutation scope so taps apply in order, with the cart's pending-change model (`createPendingChanges`) so a refused change undoes only itself and late answers after sign-out never reach the cache; failures explained in a native alert (a heart has no room for inline text). Withdrawn products stay listed with Remove; drops show "Price dropped Rs X since you saved it".
  - **Resumable actions.** The account intent becomes `open href | perform action`, with actions in a typed allow-list (`AccountAction`). The root layout supplies one handler per action type, so the auth feature never imports the features it resumes.
- **Alternatives.** A `save_to_wishlist` RPC (more surface for the same rules); a client-supplied price (untrustworthy); after sign-in, reopening the product and asking the buyer to tap again (loses the action).
- **Trade-offs.** Trigger work on every save; one `Alert` outside the inline-message pattern; hearts on listing tiles only (home rails stay compact).

## ADR-037: Server-priced carts, a device cart for guests, idempotent merge

- **Context.** Guests must be able to fill a cart without an account (ADR-031), signed-in buyers keep theirs across devices, and no price, total, limit or fee may be trusted from the device.
- **Decision.** Approved by the owner on 2026-12-02.
  - **Two stores, one price.** Customers: `cart_items` rows (writes of variant and quantity only; trigger-set added price; caps; 50 lines under a lock). Guests: ids and quantities in device storage (ADR-035). Both are priced by one invoker function, `private.price_cart`, behind `get_cart` and `quote_cart`; every write function returns the freshly priced cart, so the app never adds anything up.
  - **Line states instead of errors.** Too many, out of stock and no longer sold are line statuses with a purchasable quantity, so one bad line never blocks the cart; the subtotal counts only what can be bought.
  - **Delivery.** With the buyer's city the cart includes the server's fee (once per checkout, free at the threshold) and the total.
  - **Merge.** At sign-in each device line becomes `greatest(account, device)` quantity, not the sum, so a merge repeated after a lost response changes nothing; merged lines are then removed from the device.
  - **App.** Customer changes run in one mutation scope; quantities change immediately and totals show "Updating" until the server answers. The stepper is disabled while a change is in flight instead of debouncing taps.
- **Alternatives.** Supabase anonymous users for guest carts (affects every auth flow); summing on merge (double counts on retry unless merges are keyed); client-side totals (untrustworthy); debounced steppers (fewer requests, but the displayed quantity can disagree with the server).
- **Trade-offs.** One request per quantity tap for customers; `max` on merge under-counts when a buyer deliberately added the same item on two devices; `price_cart` and `validate_cart_lines` join the `private` functions client roles may execute (ADR-029 extension; their rights are explained in DATABASE.md → Cart).
- **Superseded in part by ADR-050.** The device cart, `quote_cart`, the merge and `validate_cart_lines` are removed; carts are account-only.

## ADR-038: Checkout integrity and order placement

- **Context.** Placing an order is the one write where money, stock and other buyers meet. It must never charge a price the buyer did not see, sell a unit twice, place an order twice on a retry, or trust anything the device sends.
- **Decision.** Approved by the owner on 2026-12-02.
  - **Quote, then confirm.** `checkout_quote(address)` prices the account cart through `private.price_cart` for the address's city and returns packages, payment limits and why the order cannot be placed (`blocker`). `place_order(key, address, expected_total)` recomputes the same quote under locks and refuses with `EL001` if the total differs. The device's total is a confirmation, never an input.
  - **Locks.** The buyer's cart lock (shared with cart writes) serialises placements per buyer; the cart's variants and then their products are locked `for no key update` in id order, so buyers sharing variants queue and buyers whose carts cross products never take product rows in opposite orders (each stock update refreshes its product). Stock is checked under those locks and decremented with a guarded update as a backstop.
  - **Idempotency.** One UUID per checkout visit, unique per buyer. Under the buyer's lock and after the sign-in, argument and customer checks, a repeat of the same request (same address and total) returns the checkout it placed with its orders' current status, so a lost response never turns into a second order or a confusing error. The same key with another address or total is refused with `EL012`: returning the first order would confirm something the buyer did not ask for. The checkout stores the request's address id for this; its total is already the confirmed total. The key is generated natively (`uuid.v4()` from `expo`: Foundation `UUID` on iOS, `java.util.UUID.randomUUID` on Android), so no dependency was added.
  - **Shape.** One checkout per tap, one order per store, items and address as snapshots, a `placed` status event per order. The delivery fee is charged once per checkout and collected with the first package (store-id order); the others carry 0. Cash on delivery only; at most 3 open checkouts per buyer and Rs 500,000 per checkout, defined once in SQL and read by the app from the quote.
  - **Lines that cannot be ordered** (out of stock, short, over the limit, no longer sold) block placement; the buyer taps "Update order", which sets the cart to what can be ordered, sees the new total and places it. Nothing is dropped silently.
  - **History is immutable**, enforced by triggers for trusted code too: checkouts, items and events never change, orders are never deleted and only their status (and `updated_at`, set by trigger) can change, and `truncate` is refused on all four tables.
  - **Counts and snapshots.** Placement adds the ordered units to each product's `sold_count` (the rows are already locked) and snapshots the ordered variant's image, falling back to the product's. An address whose city is not served gets no quote, and `place_order` checks the city before quoting, so there is no "not deliverable" blocker. The checkout insert has no conflict handling: a duplicate key fails on the unique constraint.
  - **Unknown outcomes (app).** A failure that may have placed the order (network, timeout, or a response that could not be read: `INVALID_RESPONSE_CODE`) keeps the page and the key, so a retry returns the order if it was placed. The request is remembered per account for `appConfig.checkout.unconfirmedAttemptTtlMs` (`unconfirmedOrder`), so leaving and returning reuses its key; if the buyer changed the address or cart meanwhile the server answers `EL012`, and "See your order" resends the remembered request to open what it placed. `useSingleFlight` and `Button loading` stop double taps.
- **Alternatives.** Trusting a client total (tamperable); optimistic stock without row locks (overselling the last unit); placing only the orderable lines automatically (the buyer pays for something other than what they confirmed); per-store delivery fees (the owner chose one fee per checkout); counting the COD limit per order (a cart from four sellers could never be placed); `expo-crypto` (a new dependency); `crypto.randomUUID`/`getRandomValues` (neither provided nor typed by React Native 0.88.1, checked in the installed sources; Hermes support not verified on a device).
- **Trade-offs.** A placement holds variant and product row locks for its duration, so heavy contention on one product serialises its buyers (and its other variants' stock edits); checkouts restrict profile deletion until an anonymisation path exists; a key that already placed a checkout cannot place another (`EL012` for a different address or total); a refused attempt stores nothing, so the same key may be retried after the buyer changes the address or accepts a new total.

## ADR-039: Comment length and banners are lint-enforced

- **Context.** Hard rule 6 (one short line on why) was guidance only. Comments drifted into multi-line summaries, member-by-member type docs, restatements of names and section banners.
- **Decision.** A local ESLint rule, `comments/short` (`scripts/eslint/commentRules.js`, tested with ESLint's `RuleTester`), fails any comment longer than two content lines (adjacent `//` lines count together) and any banner or divider. Tool directives (`eslint`, `@ts-`, `prettier-ignore`) are exempt. It runs on every TypeScript and JavaScript file through `pnpm lint`. Existing comments were trimmed to the rule in the same change.
- **Reason.** Length and banners are the measurable part of the rule; a lint failure stops drift by any author, human or agent, before review. Whether a short comment is needed at all stays a review judgment, guided by AGENTS.md → Comments.
- **Trade-offs.** A rare explanation that needs more room moves to docs/ and is referenced from the code. SQL is not linted: migrations and pgTAP files follow the same limits by review, with contracts (error codes, statuses, blockers) in docs/DATABASE.md.

## ADR-040: Wishlist is a tab; categories open from Home

- **Context.** Categories had a tab of its own while the wishlist, a list buyers return to, sat behind the Account screen. Browsing by category already starts from Home's category rail and from search.
- **Decision.** Approved by the owner on 2026-12-03. The tabs are Home, Wishlist, Cart and Account. Categories is a stack screen (`/shop/categories`) opened from the Home rail's "See all", search and the product page. The Wishlist tab is open to every shopper: guests see what saving does and Sign in / Create account (no redirect, so the tab always opens), and only a signed-in customer's screen requests data, which RLS limits to their own rows. Each saved item has a visible action: Add to cart when the product has one active variant (`single_variant_id` from `list_wishlist`, through the shared `useAddToCart`), Choose options (the product page) when it has several, and a disabled Out of stock otherwise; the heart removes it.
- **Alternatives.** Keeping the wishlist guarded (a guest tapping the tab would be sent away); always opening the product page from the list (an extra step for most phones and accessories, which have one variant); adding the best-offer variant of a multi-variant product (the buyer may have meant another colour or storage size).
- **Trade-offs.** One more correlated subquery per wishlist row (bounded by the 50-row page); the variant choice is made on the product page for multi-variant products.

## ADR-041: Read-only order history with status groups in SQL

- **Context.** Buyers could place orders but not find them again. Baymard ranks order tracking as the most important self-service feature, and the account hub (a later step) needs counts per status. Order statuses change only through vendor and admin work that does not exist yet.
- **Decision.** Approved by the owner on 2026-12-03 (plan step 2). Order history is read-only: no cancellation until the vendor and admin status work. Three `security invoker` functions over the existing owner-read policies, executable by `authenticated` only: `list_orders(p_status_group, p_cursor, p_limit)` (ADR-030 contract, newest first, keyset on `placed_at, id`; each filter issues its own cursors), `get_order(p_order_id)` (null for an unknown id or another buyer's order) and `order_counts()`. The nine statuses map to four buyer-facing groups (Processing, On the way, Delivered, Cancelled & returns) in one SQL function, `private.order_status_group`, used for filtering, for each row's `status_group` and for the counts, so the app never maps statuses itself. Every read returns snapshots only: titles, image keys, prices, store name and the address as placed. Dates are calendar days in Asia/Karachi, like delivery estimates. In the app, `features/orders` follows the usual layers; the list revalidates on screen focus from its first page (`useRefetchOnFocus` gained a `paginated` option), and placing an order invalidates the buyer's order keys. The confirmation screen offers one link: "View order" for one package, "View orders" (the history, where they are newest) for several, so it stays one clear secondary action.
- **Alternatives.** Reading `orders` and `order_items` directly with PostgREST (works under RLS, but the group mapping, the first-item summary and the paging contract would move to the client); joining live listings for current titles and images (history would change after the fact and could expose withdrawn listings); a status-group column on `orders` (one more value to keep in step with every status change).
- **Trade-offs.** Order rows carry only the storage key of their image, so thumbnails are drawn square; filtering by group evaluates the mapping per row of the buyer's orders (bounded by one buyer's history and the 50-row page). The status filter is screen state, not a route parameter; the account hub's shortcuts will need it in the route.

## ADR-042: Password change with the current password; other sessions end

- **Context.** Plan step 3 (Profile and security). Supabase can guard a password change in two ways: `secure_password_change` (an emailed reauthentication nonce, but only for sessions older than 24 hours) or `require_current_password` (the current password for every non-recovery session; Auth v2.187.0 and later, checked in the Auth source and the installed CLI 3.5.0). Mobile sessions live for weeks on refresh tokens, so with `secure_password_change` on, nearly every buyer would hit `reauthentication_needed` and need an emailed code.
- **Decision.** Owner decision of 2026-12-03: a password change is confirmed with the current password. `config.toml` sets `require_current_password = true` and turns `secure_password_change` off. The current password is checked by the server, never only by the app. `changePassword` calls `updateUser({ password, current_password })`, keeps this session and then signs out every other session (`signOut({ scope: 'others' })`). That step is best effort, as at reset step 3, because the password has already changed; the Security notice says when it failed. _Sign out other devices_ runs the same revoke on demand after a native confirmation. _Forgot password?_ reuses the reset flow: the auth modal stays open when a signed-in customer opens it on a reset screen, and `useRecoveryEmail` locks the email to the session's own address, so a reset never swaps accounts without a sign-out. The recovery state machine is unchanged. The new refusals map in `toAppError`: `current_password_invalid`, `current_password_required` and `reauthentication_needed` (wire codes from the Auth source; `@supabase/auth-js` 2.120 does not list the first two in its `ErrorCode` union).
- **Alternatives.** An emailed code (`reauthenticate()` + `nonce`): it proves the mailbox, not the password, and costs an email for every change. Keeping both settings on would make the form fail for any session older than 24 hours. Opening the reset flow after signing out: this would race the guards' re-render and lose the screen the buyer was on.
- **Trade-offs.** Anyone who holds an unlocked device and knows the password can change it; MFA is not in scope. A reset started while signed in replaces this device's session with the recovery session, so _Cancel reset_ ends signed out. The earlier session's refresh token is then on no device and expires on the server. Revoked sessions keep a valid access token for up to an hour. Supabase treats every emailed-code session (sign-up verification included) as a recovery session and skips the current-password check on it (SECURITY.md → Known limitations). The hosted project needs the same two settings (a manual step).

## ADR-043: Account deletion in SQL, keeping anonymised orders

- **Context.** Apple (guideline 5.1.1(v)) and Google Play require that an account created in the app can be deleted from the app, and Google also wants a web link for deletion requests. Order history is immutable and restricts profile deletion (ADR-038), and order records are needed for tax and dispute handling, which both stores allow to be kept when the app says so.
- **Decision.** Owner decision of 2026-12-03 (plan step 4): deletion is SQL only. `public.delete_account()` (invoker) → `private.delete_account()` (definer, ADR-029) acts on `auth.uid()` only. Customers only (`42501` for vendors and store owners); refused with `EL013` while an order is `placed` through `out_for_delivery`. In one transaction, under the buyer's cart lock and with their orders row-locked, it detaches the buyer's orders and checkouts (`user_id` null), strips the name, phone, street, area, landmark, postal code and label from the address snapshots (city, province and country stay), and deletes the `auth.users` row, which cascades to the profile, cart, wishlist, addresses, sessions and refresh tokens. The foreign keys stay `restrict` and only lose `not null`, so no other path can delete a buyer with orders. The immutability triggers accept exactly that detaching update, and only while a transaction-local setting that the definer sets names the row's owner; every other change stays refused for every role (DATABASE.md → Account deletion). The app's screen (Security → _Delete account_) explains what is deleted and kept, asks for a typed confirmation word, and then signs the device out through the normal sign-out path, which clears the cache and the device-held history.
- **Alternatives.** An Edge Function calling the Auth admin API with the service-role key: a second runtime and a secret to hold, an extra network hop, and the redaction would still have to run in SQL first, in a separate transaction from the user deletion. `on delete set null` on the foreign keys: the cascade's update still has to pass the immutability triggers, and any deletion outside the function (dashboard, admin API) would then fail with a trigger error instead of a clear foreign-key error. Deleting or hashing the orders: loses records the business must keep. Soft deletion (a flag on the profile): personal data would stay, which the store policies do not accept.
- **Trade-offs.** The function owner must be able to delete from `auth.users` (true locally; to verify on the hosted project). A buyer must wait for open orders to finish. Vendors cannot delete their account in the app yet. An access token issued before the deletion remains valid until it expires (up to 1 hour) but matches no row. Admin tooling that deletes buyers must reuse this path. The web deletion page for Google Play is the owner's (manual).

## ADR-044: Notification preferences stored on the account, before push exists

- **Context.** Plan step 5. Push notifications need `expo-notifications`, an EAS project id, FCM and APNs credentials, a development build and a server that sends; none of that exists. The owner decided on 2026-12-03 that the settings screen comes now and push is a later, separate task, with the preferences stored on the account and no new library.
- **Decision.** A `notification_preferences` table, one row per customer (`user_id` primary key → profiles, `on delete cascade`, so account deletion removes it): `order_updates` and `price_drops` default on, `offers` defaults off because marketing is opt-in. Owner-only select, insert and update, customers only on insert, column grants for the three choices only, no delete. A missing row means the defaults; the app upserts one column on the first and every later change (PostgREST upsert, no function to pin). The app's `features/notifications` holds the service, hooks and `NotificationsScreen` (three switches, honest copy that nothing is sent yet and that order updates always appear in My orders, _Open phone settings_ through React Native's `Linking.openSettings()`). Toggles are optimistic, serialised and drawn with `createPendingChanges`. The switch row became a shared `SwitchRow` (`components/ui`), also used by the filter sheet.
- **Alternatives.** Keeping the choices on the device: lost on reinstall or a second phone, and a sender could not read them. Columns on `profiles`: widens a table every screen reads and whose grants guard identity. A `set_notification_preference` RPC: works, but adds a function to pin while the grants and policies already make the upsert safe. Adding `expo-notifications` now to show the phone's permission state: a native dependency and a development build for a screen that sends nothing.
- **Trade-offs.** The app mirrors the column defaults for a customer without a row, so changing a default needs both. Preferences are per account, not per device. The screen cannot show whether the phone allows notifications; it links to the phone's settings instead. The sender built later must read these choices with trusted rights and honour them.

## ADR-045: Seed data allowed on staging, never on production

- **Context.** The owner wants a hosted staging project, used for demos and never going live, to show a realistic catalog. ADR-032 made the seed local only, and its header said never to run it against a hosted project. This entry supersedes that part of ADR-032.
- **Decision.** The seed (`supabase/seed.sql` and the images from `pnpm seed:images`) may be loaded into a staging or demo project and never into production. Production must not hold it because it creates vendor accounts and stores that do not exist, with prices that only resemble the market. Real catalog data comes from vendors and reviewed imports. On staging the seeded vendor accounts still cannot sign in: they have no password, and their `@seed.electra.test` addresses use a reserved domain, so a reset code can never be delivered. The owner runs the load; agents prepare it but never touch a hosted project. The steps are in the README (_Seeding a staging project_): prove the migrations locally first; name the project with `--remote=<ref>` on every command, so the linked project cannot decide; then run `db push --include-seed` and `seed buckets`, and verify with read-only queries. The catalog was brought up to the Pakistani market as of December 2026 at the same time, and 51 of 55 image keys now use hand-picked Unsplash or Pexels photos.
- **Alternatives.** Keeping staging empty: a demo would have nothing to show. A separate staging-only seed: two catalogs to keep in step. Copying data from production: there is none, and production data must never leave it.
- **Trade-offs.** The seed only inserts, so a changed catalog reaches staging only through `db reset --remote`, which deletes all staging data. Unsplash's CDN sometimes serves a different encoding of the same photo, with or without processing parameters. `pnpm seed:images` then fails on the SHA-256 check rather than accept unreviewed bytes, and the git-ignored download cache keeps a verified copy. A failure means checking the new file by eye and updating its pin. Prices date quickly, so they need checking again before a demo that depends on them.

## ADR-046: Adding to the cart needs an account

- **Context.** The owner decided (2026-12-03) that Add to cart works for signed-in customers only and that guests go through sign-in first, as for the wishlist. This supersedes the guest half of ADR-037's "two stores".
- **Decision.** `useAddToCart` runs through `useAccountAction` with a new allow-listed action, `{ type: 'addToCart', variantId }`. Customers add at once; guests get the sign-in modal and the root's handler (`useCartIntentHandler`) finishes the add once the route is `customer`, announcing success or showing an alert on failure. `useCartActions().add` now writes only the account cart and rejects without a customer. "Added" is read from the server cart (`useCartVariantIds`), so it survives the sign-in round trip, shows on every screen and clears when the line is removed. Device carts saved by earlier versions still merge at sign-in, and guests can still change or remove those lines; `quote_cart` therefore stays executable by `anon`.
- **Alternatives.** Removing the device cart, `quote_cart` and the merge now: carts already on phones would be lost on update. Keeping guest adds: the owner's decision is account-only adds.
- **Trade-offs.** Adding needs a connection, where a guest's add used to work offline. The device-cart code stays until no supported version can create guest lines; removing it then means dropping `quote_cart` for `anon`, the merge, `guestCart` and the guest branches of `useCart`.

## ADR-047: A stack inside each tab; the tab bar hides only in checkout

- **Context.** Every screen pushed from a tab sat on the shop stack above the tabs, so the tab bar vanished on product, listing, search, orders and settings screens. The owner decided (2026-12-03) to keep it everywhere except checkout and order confirmation.
- **Decision.** `shop/(tabs)` holds one Expo Router group per tab, sharing one stack layout through array syntax, `(home,wishlist,cart,account)`, with an anchor for every group (Expo Router's ranking needs one per group; verified in 58.0.33's `getStateFromPath-forks`). Browsing screens (categories, category listing, product, search, results) exist once per tab and open in the current tab. Orders, addresses and account settings live only in `(account)`, so links to them switch to the Account tab, and its stack guards them with `Stack.Protected`. Checkout, order confirmation and the address forms stay on the shop stack above the tabs, which hides the bar with no toggling. URLs did not change, so `routes` and `hrefs` are unchanged. Pinned bottom content uses `BottomInset` (`BottomBar`, `Screen footer`), because native tabs inset only the first scroll view on iOS.
- **Alternatives.** Toggling `NativeTabs` `hidden` from the focused route (one stack, but the bar animates in and out on every push); duplicating account screens per tab (ambiguous links; a guard per copy); JS tabs (lose the native iOS 26 bar).
- **Trade-offs.** Each tab keeps its own history, so the same product can be open in two tabs. A guest following a link to an account screen lands on the Account tab, not Home. The behaviour is proven with router tests over the real layouts (tabs are a `Slot` in Jest); the native bar, insets and back gestures need a device check.

## ADR-048: Full-screen photos are a route, not a `Modal`

- **Context.** The photo viewer was an RN `Modal` rendered inside the product page. RN delivers touches through the React tree, so every tap in it first passed the product page's scroll view, the tab stack and a second gesture root. Its close button failed for some photos and some sessions (owner report, 2026-12-03); a scroll view that believes it is still decelerating claims every tap beneath it (`ScrollView._isAnimating`), which matches that pattern.
- **Decision.** `/shop/p/[slug]/photos?variant=&photo=` is a screen on the shop stack presented as a native `fullScreenModal`. It reads the product from the query cache (`useProduct`), validates every param (position bounded by `appConfig.catalog.maxPhotoIndex`), and closes with `router.back()`, or opens the product page when there is no history. The close button stays in loading, error and unavailable states. Android back and deep links work like any screen.
- **Alternatives.** Keep the `Modal` and chase each interceptor (each fix guesses one path); a JS overlay inside the page (same React ancestors).
- **Trade-offs.** One more route and the photo position in the URL. Opening photos keeps the product query alive, which it already was.

## ADR-049: Listings offer only filters that apply, and count what is filtered

- **Context.** The owner found filters that could not apply (PTA on headphones), a count that ignored applied filters, and a list that stayed scrolled down after a filter changed (2026-12-03).
- **Decision.** `catalog_facets` counts every fixed filter over the scope (stock, PTA approved, condition, warranty, ratings at each whole star), with the same tests `list_products` applies. The sheet uses one rule for every section (`filterAvailability`): offer an option only when some matches have it and not all, a switch only when it keeps some matches but not all, a price range only when prices differ; selected options always stay. While counts are unknown (loading, offline, an older database) every fixed filter is offered, so nothing breaks. The listing's count is `count_products`, the `list_products` predicate without sort or paging, capped at 1001; a pgTAP test pins the two equal. `PaginatedQuery.listKey` (a hash of the query key) keys the list, so a new query mounts a new list from the top.
- **Alternatives.** Hard-coding which filters belong to which category (drifts as the catalog grows); disjunctive facets, each counted under every other applied filter (one query per facet per change); returning a total with every list page (changes the shared page contract and counts on every page).
- **Trade-offs.** Option counts describe the scope, not the other applied filters, so an option can still lead to no results in combination. `count_products` repeats `list_products`' predicate; the pgTAP equivalence test and this ADR are the guard, and both must change together.

## ADR-050: The cart is account-only; the guest cart is removed

- **Context.** ADR-046 made adding to the cart account-only but kept the device cart, `quote_cart` and the merge for carts saved by earlier versions. The app has never been released (owner, 2026-12-04), so no such cart exists. This supersedes the guest half of ADR-037 and ADR-046's transition.
- **Decision.** A migration drops `public.quote_cart`, `public.merge_cart` and `private.validate_cart_lines`, and revokes `anon`'s execute on `private.price_cart`; `get_cart`, the cart writes and checkout keep pricing through it as the signed-in buyer. The app loses the device cart (`guestCart`, its device key), the merge (`guestCartMerge`), checkout's wait for it and the merge notices. Guests see `SignInPrompt` on the Cart tab, shared with the Wishlist tab. Pricing tests moved from `quote_cart` to `price_cart` and the account cart.
- **Alternatives.** Keeping the transition code until a later release: it protects carts that do not exist.
- **Trade-offs.** None for buyers. Signed-out clients can no longer reach any cart function, which narrows what `anon` can execute.

## ADR-051: The photo viewer's close item lives in the native header

- **Context.** The viewer's close button sometimes sat flush under the status bar and did not respond (owner report, 2026-12-04). `PhotoViewerFrame` placed it below a `react-native-safe-area-context` `SafeAreaView`. A native modal is presented in its own view-controller hierarchy, outside the root `RNCSafeAreaProvider`, so that view becomes its own provider (`findNearestProvider`), starts from zero insets (the shadow state's default) and is corrected only when UIKit reports its insets during the presentation; the viewer also remounted that view when the product finished loading. Whether the correction lands before the buyer sees the screen varies, and a button under the status bar does not reliably receive taps (the owner's report).
- **Decision.** This supersedes ADR-048's in-page header. The photos route keeps the native stack header (`headerShown: true`); `PhotoViewerFrame` sets its title (the photo position) and a `CloseButton` as `headerLeft` through `Stack.Screen` in every state (loading, error, unavailable, photos). On iOS react-native-screens presents a modal with a header inside its own navigation controller, so UIKit lays the bar out below the status bar; on Android the header applies the status-bar inset like every pushed screen. The zoom hint sits in `BottomInset`. Close is on the leading side, as in the auth modal.
- **Alternatives.** A `SafeAreaProvider` inside the modal (renders nothing until its first measurement, which can still arrive mid-presentation); react-native-screens' `SafeAreaView` (reads the screen's own insets, but its state also starts at zero until the view reaches the window); padding from `useSafeAreaInsets` (the root window's insets: right for this presentation, but hand-computed layout the native header already does).
- **Trade-offs.** The title no longer carries an Android live region; each photo's label still states its position. A router test pins the structure (close inside the header of the modal, no `RNCSafeAreaView` between them); placement on a real device still needs a check.

## ADR-052: Pull down to close the photo viewer, on black

- **Context.** The owner asked for the viewer to close when a photo is pulled down, and for a black viewer in both color schemes, as in Photos and large shopping apps (2026-12-04).
- **Decision.** The pull is a one-finger pan in `ZoomableView`, enabled only while the photo is not zoomed, that activates only downward (`activeOffsetY` > 0) and fails if the finger first moves sideways (`failOffsetX`), so the horizontal pager keeps sideways swipes. It competes (`useCompetingGestures`) with the simultaneous pinch, zoomed pan and double tap, so the first to start wins. It lives in `ZoomableView` because the zoom state is there on the UI thread and one detector composes every photo gesture. Release decides through `shouldDismissPhoto` (pure, tested): at least `photoDismiss.distance` (120 pt) down unless flicked back up, or a downward flick of `photoDismiss.velocity` (1000 pt/s); otherwise it springs back. Closing calls the screen's `close` on the JS thread (`scheduleOnRN`), which runs once, so a ✕ tapped during the release cannot pop the product page too. The photo shrinks to `minScale` with the pull; under Reduce Motion it only follows the finger and Reanimated's default `ReduceMotion.System` snaps it back. `onAccessibilityEscape` on the frame closes the viewer; the ✕ stays for VoiceOver and Android back is unchanged. Black uses new `media`/`onMedia` tokens (identical in both schemes); the route sets `useMediaScreenOptions` (header background, tint and title, `headerUserInterfaceStyle: 'dark'`, content background) so the first frame is already black; the frame wraps its content and the header's ✕ in `ColorSchemeScope scheme='dark'`, so placeholders, empty and error states and the hint stay legible; the status bar is a light `expo-status-bar` entry mounted by the frame and popped when it unmounts.
- **Alternatives.** The native stack's `statusBarStyle` (needs `UIViewControllerBasedStatusBarAppearance` YES; Expo's iOS template sets NO and `expo-status-bar` relies on it); a gesture wrapping the pager (no synchronous zoom state; a second detector around the scroll view); fading the backdrop to show the product page: a `fullScreenModal` (`UIModalPresentationFullScreen`) removes the presenting view, so only `transparentModal` could show it, which would also need the native header to fade, against ADR-051.
- **Trade-offs.** The background does not fade during the pull; the native fade transition reveals the product page once released. Gestures, the status bar on close and the header on iOS 26 need device checks; Jest cannot load Reanimated here, so only the decision, theming and closing paths are tested.

## ADR-053: Browsing history follows a session that ended while the app was closed

- **Context.** `useOnSignOut` saw a session end only within one run. A session that expired or was revoked while the app was closed left its recent searches and recently viewed products for the next person on the device (pre-merge review, 2026-12-04).
- **Decision.** `useOnSignOut` writes a device marker (`deviceKeys.signedInSession`, `true`, Zod-validated) whenever a user is signed in. When auth settles signed out and the marker is set, or a user signs out in this run, it calls `onSignOut` and then removes the marker, so a cleanup cut short runs again on the next launch. The delivery city still stays (ADR-035).
- **Alternatives.** Clearing history on every signed-out launch (loses a guest's own history); storing the user id (account data on the device for no extra benefit).
- **Trade-offs.** One small device write per sign-in. History browsed as a guest before signing in is cleared with the session's.

## Dependencies added

| Package                                                                                             | Why                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@supabase/supabase-js`                                                                             | Official Supabase client (Auth, PostgREST)                                                                                                                     |
| `react-native-url-polyfill`                                                                         | Required by supabase-js on React Native (official quickstart)                                                                                                  |
| `expo-secure-store`                                                                                 | Encrypted session storage (ADR-004)                                                                                                                            |
| `@tanstack/react-query`                                                                             | Server-state caching (ADR-010)                                                                                                                                 |
| `react-hook-form`, `@hookform/resolvers`, `zod`                                                     | Forms + shared validation schemas                                                                                                                              |
| dev: `jest`, `jest-expo`, `@types/jest`, `@testing-library/react-native`                            | Unit/component/router tests                                                                                                                                    |
| dev: `eslint`, `eslint-config-expo`, `prettier`, `eslint-config-prettier`, `eslint-plugin-prettier` | Lint + formatting per Expo docs                                                                                                                                |
| dev: `supabase`                                                                                     | CLI for local stack, migrations, type generation, pgTAP                                                                                                        |
| `@react-native-community/netinfo`                                                                   | Connectivity for TanStack Query's online manager (ADR-021)                                                                                                     |
| dev: `eslint-import-resolver-typescript`                                                            | Resolves the `@/` alias for import lint rules under pnpm (ADR-023)                                                                                             |
| `expo-image`                                                                                        | Disk/memory image cache, thumbhash placeholders, list recycling (owner-approved 2026-12-02)                                                                    |
| `@shopify/flash-list`                                                                               | Recycling lists for large catalogs on low-end Android (ADR-030)                                                                                                |
| `expo-sqlite`                                                                                       | On-device preferences via its key-value store (ADR-035; owner-approved 2026-12-02)                                                                             |
| `react-native-gesture-handler`                                                                      | Pinch, pan and double-tap photo zoom on iOS and Android, with the template's `react-native-reanimated` and `react-native-worklets` (owner-approved 2026-12-02) |

Template dependencies kept but currently unused by app code: `expo-font`, `expo-web-browser`, `react-native-web`, `react-dom`. They are part of the default SDK 58 template and expected peers for Expo Router/web; remove only after verifying with `pnpm dlx expo-doctor`.
