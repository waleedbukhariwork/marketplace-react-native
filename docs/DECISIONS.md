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

## Dependencies added

| Package                                                                                             | Why                                                                |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `@supabase/supabase-js`                                                                             | Official Supabase client (Auth, PostgREST)                         |
| `react-native-url-polyfill`                                                                         | Required by supabase-js on React Native (official quickstart)      |
| `expo-secure-store`                                                                                 | Encrypted session storage (ADR-004)                                |
| `@tanstack/react-query`                                                                             | Server-state caching (ADR-010)                                     |
| `react-hook-form`, `@hookform/resolvers`, `zod`                                                     | Forms + shared validation schemas                                  |
| dev: `jest`, `jest-expo`, `@types/jest`, `@testing-library/react-native`                            | Unit/component/router tests                                        |
| dev: `eslint`, `eslint-config-expo`, `prettier`, `eslint-config-prettier`, `eslint-plugin-prettier` | Lint + formatting per Expo docs                                    |
| dev: `supabase`                                                                                     | CLI for local stack, migrations, type generation, pgTAP            |
| `@react-native-community/netinfo`                                                                   | Connectivity for TanStack Query's online manager (ADR-021)         |
| dev: `eslint-import-resolver-typescript`                                                            | Resolves the `@/` alias for import lint rules under pnpm (ADR-023) |

Template dependencies kept but currently unused by app code: `expo-font`, `expo-web-browser`, `react-native-reanimated`, `react-native-worklets`, `react-native-web`, `react-dom`. They are part of the default SDK 58 template and expected peers for Expo Router/web; remove only after verifying with `pnpm dlx expo-doctor`.
