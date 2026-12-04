# AGENTS.md: Electra Marketplace

Instructions for AI coding agents (and humans) working in this repository. Read this fully before changing code. Deeper detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATABASE.md](docs/DATABASE.md), [docs/SECURITY.md](docs/SECURITY.md), [docs/DECISIONS.md](docs/DECISIONS.md).

## Hard rules (apply to every change, every time)

1. **Security first, end to end.** Every feature is secure in the database (RLS, grants, constraints, trusted functions), in the transport (typed clients, timeouts, validated responses) and in the app (validated input, no leaked errors or secrets). UI-level checks are never the security boundary.
2. **Centralized, one place to change.** Anything shared lives in exactly one module and is reused everywhere (see [Centralized building blocks](#centralized-building-blocks)). Never re-implement error handling, form setup, API calls, loading/error states, routes, query keys, config values or copy inline. If something new will be shared, centralize it first.
3. **Consistent layering across the whole repo.** Every feature follows the same layers and data flow (see [Layering](#layering)). No shortcuts across layers.
4. **Consistency, scalability, reliability.** Same patterns for the same problems. Code must behave correctly on slow/offline networks, expired sessions and malformed input.
5. **Zero AI slop.** Code and docs read like they were written by a careful senior engineer: precise names, no filler, no redundant abstractions, no dead code, no speculative features.
6. **Comments only where needed.** One short line on _why_, two at most (`comments/short` fails lint beyond that); never restate the code, narrate or add banners. When in doubt, delete it. Rules and examples: [Comments](#comments).
7. **The owner controls migrations and git.** Agents never apply database migrations (`supabase db push`, SQL against hosted projects) and never `git push`. Agents `git commit` **only when the owner explicitly asks in that moment**, then as logical, focused commits (one concern each: e.g. tooling, database, a feature, docs), with professional Conventional Commit messages (`type(scope): imperative summary` plus a body explaining why), and **no `Co-Authored-By` or other attribution trailers**.
8. **One import/export standard, everywhere.** Every file follows [Imports and exports](#imports-and-exports). It is enforced by TypeScript (`verbatimModuleSyntax`) and ESLint; never disable or bypass it.
9. **Every decision supports these rules.** If a requested approach conflicts with them, say so and propose a compliant alternative.

## Product context

Electra is a multi-vendor electronics marketplace, launching in Pakistan and designed for later international expansion. This repo is the **iOS/Android app** (Expo + React Native) for two account types:

- **Customer**: discovers and buys electronics.
- **Vendor**: runs a store and sells products.

Super Admin is a **separate web app**. Never build admin features into this app.

Implemented: app foundation, design system, authentication (sign-up, email verification by code, sign-in, password reset by code, sign-out, session restoration), guest browsing in a tabbed shop with sign-in as a modal, vendor route separation, `profiles` + `stores` with RLS, shared pagination and money building blocks, the public catalog (home, categories, listings with filters), search with suggestions and typo correction, the product page with delivery estimates, the wishlist, the cart (account-only; guests are asked to sign in), the address book, checkout with cash on delivery (one order per seller, order confirmation), read-only order history (list by status group, order details, counts), the Account tab hub (order shortcuts and the latest active order, shopping and settings entries, delivery city, help and legal links once configured), profile and security settings (edit name, change password with the current password, sign out other devices), account deletion for customers (past orders kept, detached and without the delivery contact), and notification preferences stored on the account (nothing sends notifications yet). Guest browsing, sign-in as a modal and the buyer flows are covered by unit and component tests only; behaviour on a device is not yet verified (ADR-031). Not built yet: order cancellation, reviews, online payments, email change, avatar upload, vendor account deletion, push notifications.

## Expo has changed: do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS, or React Native API:

1. Read the `expo` major version in `package.json` (currently **SDK 58**, React Native 0.88, React 19.3).
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt and follow links to the specific page. Never answer from memory.

Same for Supabase (`@supabase/supabase-js` v2), TanStack Query v5, Zod v4 and pnpm: check current docs or the installed type definitions before using an API.

## Commands

This project uses **pnpm** (pinned in `packageManager`; settings in `pnpm-workspace.yaml`).

```bash
pnpm install                    # install (dependency build scripts are deny-by-default; see pnpm-workspace.yaml)
pnpm expo install <package>     # ALWAYS use to add deps: resolves SDK-compatible versions (--dev for dev deps)
pnpm start                      # Expo dev server
pnpm ios | pnpm android
pnpm typecheck                  # tsc --noEmit
pnpm lint                       # expo lint (ESLint flat config + Prettier)
pnpm format                     # prettier --write .
pnpm test                       # Jest
pnpm check                      # typecheck + lint + test: run before declaring work done
pnpm ci:local                   # every CI step, on a freshly reset local database (Docker; wipes local data)
pnpm db:start | db:stop         # local Supabase (Docker)
pnpm db:reset                   # re-apply migrations + seed to the LOCAL database
pnpm test:db                    # pgTAP database tests (local)
pnpm db:types                   # regenerate src/lib/supabase/database.types.ts (needs db:start)
pnpm db:types:check             # fail if generated types drift from migrations (CI runs this)
pnpm seed:build                 # regenerate supabase/seed.sql from scripts/seed/catalog.json (never edit seed.sql)
pnpm seed:images                # build local seed images (stock photos or placeholders) into supabase/seed-assets
pnpm seed:storage               # re-upload seed images to local Storage (after a Storage timeout on reset)
pnpm dlx expo-doctor            # diagnose dependency/config issues
```

## Layering

```text
src/app (route)            thin: re-exports a screen; root layout owns guards
  → features/<f>/screens   compose components; read hooks; no data access
  → features/<f>/hooks     TanStack Query useQuery/useMutation with queryKeys
  → features/<f>/services  the ONLY place that calls Supabase / external APIs; return typed data or throw AppError
  → lib/supabase/client | lib/api/httpClient
  → Postgres (RLS, grants, constraints) / external service
```

These boundaries are **enforced by ESLint** (`layering/*` blocks in `eslint.config.js`); a violation fails `pnpm lint` and CI. Never disable the rule; if a boundary is genuinely wrong, change it in `eslint.config.js` with an ADR.

- Screens and feature components never import services, the Supabase client/SDK or `lib/api`. Type-only `@supabase/*` imports are allowed.
- Hooks and feature providers reach data only through their own feature's services (relative imports).
- Services never import React, React Native, Expo Router, TanStack or components.
- A feature may use another feature's hooks and components, never its services.
- `components/ui` imports only `theme` and `i18n`. `components/form` imports `ui` and react-hook-form. `components/shared` may use `lib` but no feature code.
- `lib` never imports features, components or the app shell. `config`, `i18n` and `theme` import nothing app-level.
- Route files contain no logic (only `_layout.tsx` guards and the `index.tsx` redirect).
- Tests sit in `__tests__/` next to the code; never inside `src/app/`.

## Imports and exports

Enforced by `verbatimModuleSyntax` (tsconfig) and the `imports-exports/*` + `layering/*` blocks in `eslint.config.js`. Most ordering issues auto-fix with `pnpm exec eslint . --fix`.

**Exports**

- Named exports only. Default exports exist only where Expo Router requires them (`src/app/**`): route files are `export { XScreen as default } from '@/features/...'`.
- Never `export *`. Index files (`components/ui`, `components/form`, `i18n`, `lib/errors`, `lib/api`, `theme`) list every public name explicitly, so a module's API is deliberate.
- Types are exported with `type` (`export { Button, type ButtonProps }`). No mutable exports (`export let`).

**Imports**

- Paths: relative only inside the current module (same feature or folder), never climbing more than one level (`../../` is an error). Everything else uses the `@/` alias.
- A module with an index file is imported through it (`@/components/ui`, never `@/components/ui/Button`). Inside that module, import siblings directly, never the module's own index.
- Type-only imports use `type` (`import type { X }`, or inline `import { a, type X }` when mixed).
- Order, alphabetised, one blank line between groups: (1) packages, (2) `@/` aliases, (3) relative. No duplicate imports of the same module.
- No import cycles. No importing package internals (`*/build/*`, `*/dist/*`, `*/src/*`) or `src/...` paths. Only declared dependencies; devDependencies only in tests and config.
- No dynamic `import()` or `require()` in app code (tests may use `jest.requireActual`).
- Side-effect-only imports are allow-listed (`react-native-url-polyfill/auto`); add to the list only with review.
- `process.env` is read only in `src/config/env.ts`, which validates values and rejects secret keys.
- Images used by code live in `src/assets` and are imported as `@/assets/...` (typed by `src/types/assets.d.ts`). App icons and splash images in `assets/images` are generated: never edit them by hand.

## Centralized building blocks

Use these. Do not create parallel versions.

| Concern                                                | One place                                                                               | Use it like                                                                                                                 |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| App constants (timeouts, stale times, retries, splash) | `src/config/app.ts`                                                                     | `appConfig.network.requestTimeoutMs`                                                                                        |
| One-time code length, expiry, resend cooldown          | `src/config/otp.json` → `appConfig.auth`                                                | also read by the email generator; a test checks `config.toml` and templates                                                 |
| Route paths                                            | `src/config/routes.ts`                                                                  | `router.push(routes.signIn)` (never string literals)                                                                        |
| Public env config + secret-key guard                   | `src/config/env.ts`                                                                     | `env.supabaseUrl`                                                                                                           |
| Error type                                             | `src/lib/errors/AppError.ts`                                                            | `AppError { kind, userMessage, code }`                                                                                      |
| Error normalisation                                    | `src/lib/errors/toAppError.ts`                                                          | `toAppError(e)`, `getErrorMessage(e)`                                                                                       |
| All user-facing copy (screens, errors, validation)     | `src/i18n` (`en.ts` catalog)                                                            | `copy.auth.signIn.title`, `formatMessage(copy.x, { email })`                                                                |
| Error logging / monitoring seam                        | `src/lib/logger.ts` + query/mutation caches in `queryClient.ts`                         | automatic for queries/mutations; `logger.error` elsewhere                                                                   |
| Supabase client                                        | `src/lib/supabase/client.ts`                                                            | services only                                                                                                               |
| Supabase result handling                               | `src/lib/supabase/result.ts`                                                            | `throwIfError(error)`, `unwrap(response)`, `unwrapAs(response, schema)` for untyped (`jsonb`) results                       |
| External REST APIs                                     | `src/lib/api/httpClient.ts`                                                             | `client.get(path, { schema })`; without a schema the result is `unknown`                                                    |
| Timeouts / cancellation                                | `src/lib/api/fetchWithTimeout.ts`                                                       | used by both clients                                                                                                        |
| Query client, retry policy                             | `src/lib/query/queryClient.ts`                                                          | provided in `AppProviders`                                                                                                  |
| Query keys                                             | `src/lib/query/queryKeys.ts`                                                            | `queryKeys.profile.own(id)`                                                                                                 |
| Offline / foreground behaviour                         | `src/lib/query/appLifecycle.ts`                                                         | wired once in `AppProviders`; queries pause offline, mutations fail fast                                                    |
| Connectivity in UI                                     | `useIsOnline` / `OfflineBanner` (root layout)                                           | `const isOnline = useIsOnline()`                                                                                            |
| Forms                                                  | `src/lib/forms/useZodForm.ts`                                                           | `const { control, submit } = useZodForm(schema, { defaultValues })`                                                         |
| Form fields                                            | `src/components/form`                                                                   | `FormTextField`, `FormEmailField`, `FormPasswordField purpose`, `FormOtpField`                                              |
| One-time code input                                    | `OtpInput` (`components/ui`) via `FormOtpField`                                         | one hidden input drawn as cells; strips pasted separators; `onComplete` fires once                                          |
| Code screens (verify email, reset step 2)              | `CodeEntryForm` + `ResendCode` (`features/auth/components`)                             | never compose code entry or resend by hand                                                                                  |
| Resend cooldowns                                       | `useCodeResend` + `codeCooldowns` (`features/auth/hooks`)                               | `startCodeCooldown(purpose, email, ms)` after any send                                                                      |
| Countdowns                                             | `useCountdown` (`src/lib/time`)                                                         | derived from the wall clock, never from counting ticks                                                                      |
| No double submission                                   | `useSingleFlight` (`src/lib/query`)                                                     | `runOnce(() => mutation.mutateAsync(values))`                                                                               |
| Overlapping optimistic changes                         | `createPendingChanges` (`src/lib/query`)                                                | cart and wishlist: shown = last accepted value + pending changes; a failure drops only its own change                       |
| Password reset state                                   | `authState` + `recoveryMachine` (pure)                                                  | `awaiting_password` confines the user to `/new-password` (route `recovery`)                                                 |
| Password change, other sessions                        | `useChangePassword`, `useSignOutOtherSessions` (`features/auth/hooks`)                  | the server checks the current password; other sessions end after a change (best effort)                                     |
| Account deletion                                       | `useDeleteAccount` (`features/auth/hooks`)                                              | the server deletes and redacts; this device then signs out through the normal sign-out path; `EL013` while an order is open |
| Reset email                                            | `useRecoveryEmail` (`features/auth/hooks`)                                              | signed in: the session's own email, locked; guests: the validated route param                                               |
| Own profile                                            | `useOwnProfile`, `useUpdateProfile` (`features/auth/hooks`)                             | a save writes the returned profile into `queryKeys.profile.own(id)`                                                         |
| Validation schemas                                     | `src/features/<f>/schemas`                                                              | shared by forms and services                                                                                                |
| Inline errors / success notices                        | `InlineMessage` (`components/ui`)                                                       | `<InlineMessage message={getErrorMessage(m.error)} />`                                                                      |
| Warnings before an action                              | `Notice` (`components/ui`)                                                              | what the buyer must read before going on (checkout, account deletion); errors stay in `InlineMessage`                       |
| Full-screen loading                                    | `LoadingView`                                                                           | only while the app route resolves; screens with known content pass a `skeleton` instead                                     |
| Error screen with retry                                | `ErrorState`                                                                            |                                                                                                                             |
| Query loading/error/content                            | `QueryStateView` (`components/shared`)                                                  | `<QueryStateView query={q} skeleton={…}>{(data) => …}</QueryStateView>`; handles offline, keeps data on refresh errors      |
| Paginated lists (server → screen)                      | `pageSchema` → `usePaginatedQuery` → `PaginatedList`                                    | never hand-roll paging (ARCHITECTURE → Pagination)                                                                          |
| Loading placeholders                                   | `Skeleton`, `RowSkeletons`, `FormSkeleton`, `Shimmer` (`components/ui`)                 | shaped like the content; one synced UI-thread sweep, still under reduce motion; `RemoteImage` shimmers until shown          |
| Money display                                          | `formatMoney`, `discountPercent` (`src/i18n`); `Price`                                  | integer minor units + currency; never format or compute prices inline                                                       |
| Prices for screen readers                              | `priceAccessibilityText` (`src/i18n`)                                                   | price, previous price and saving in one label; `Price` uses it                                                              |
| Chips, badges, icon buttons                            | `Chip`, `Badge`, `IconButton` (`components/ui`)                                         | filters, statuses and icon actions; 48-pt targets and labels built in                                                       |
| Section headings                                       | `SectionHeader` (`components/ui`)                                                       | headline + optional end text action ("See all"); action flush with the content edge, 48-pt target by hit slop               |
| Settings-style lists                                   | `SettingsSection` + `SettingsRow` (`components/ui`)                                     | titled card of rows (icon, label, optional value, chevron; `external` for web links); `null` rows are skipped               |
| Help and legal links                                   | `appConfig.support.urls` → `HelpAndLegal` (`features/account`)                          | `null` until the owner sets a URL; a row shows only when set; never invent URLs                                             |
| Button loading                                         | `Button loading`                                                                        |                                                                                                                             |
| Fixed bottom actions                                   | `BottomBar` (`components/shared`); `Screen footer`; both use `BottomInset`              | clears the home indicator and the native tab bar; never pin a footer `View` by hand                                         |
| Text input style                                       | `inputTypography` (`src/theme`)                                                         | single-line inputs never take a `lineHeight` (iOS clips descenders); never spread `typography.*` into a `TextInput`         |
| Custom form controls                                   | `FieldFrame` + `useFieldBoxStyle` (`components/ui`)                                     | label, control, then error or hint; the box with focus, error and disabled states; never draw a field frame by hand         |
| Avatar, Home greeting                                  | `Avatar` (`components/ui`); `HomeAccountBar` (`features/account`)                       | initials from `accountInitials`; decorative, so the surrounding element announces the name                                  |
| Destructive buttons                                    | `Button variant='danger'`                                                               | irreversible actions (account deletion)                                                                                     |
| Layout spacing                                         | `Column gap` + `theme` tokens                                                           | no ad-hoc spacing numbers                                                                                                   |
| Design tokens / theming                                | `src/theme`                                                                             | `useThemedStyles(createStyles)`                                                                                             |
| Logo                                                   | `BrandMark` (`components/ui`); art in `assets/brand`                                    | `<BrandMark size={48} decorative />`; regenerate assets with `pnpm brand:build`                                             |
| Auth email templates                                   | `scripts/brand/build-email-templates.mjs`                                               | `pnpm email:build`; never edit `supabase/templates/*.html` by hand                                                          |
| Native stack headers                                   | `useStackScreenOptions` (`components/shared`)                                           | `<Stack screenOptions={useStackScreenOptions()}>`: opaque, themed, never overlapping                                        |
| Screens over black media                               | `useMediaScreenOptions` (`components/shared`); `ColorSchemeScope` (`src/theme`)         | route options give a black header; content in `ColorSchemeScope scheme='dark'`; `media`/`onMedia` tokens                    |
| Modal sheets                                           | `SheetModal` (`components/shared`)                                                      | `<SheetModal title={t.title} onClose={onClose}>`; mount only while open; never compose `Modal` + header by hand             |
| Close (✕)                                              | `CloseButton` (`components/ui`)                                                         | modals, sheets and `headerLeft` of modal routes; labelled, 48-pt target                                                     |
| Session                                                | `AuthProvider` / `useAuth`                                                              |                                                                                                                             |
| Route decision                                         | `resolveAppRoute` + `useAppRoute`; `canBrowseShop`                                      |                                                                                                                             |
| Account-only actions (guest → sign in → finish)        | `useAccountAction` + `AccountAction` allow-list; handlers at root                       | add new action types to the union and to the root layout's handlers                                                         |
| Product card mapping                                   | `catalog/schemas/productMapping` + `productImageUrl` (`lib/supabase/storage`)           | every service returning cards maps through it                                                                               |
| Wishlist heart                                         | `WishlistButton` (`features/wishlist/components`)                                       | a `ProductTile` `accessory`; `ProductListing` and the Wishlist tab render it, with `WishlistItemActions` on the tab         |
| Signed-in customer id                                  | `useCustomerId` (`features/auth/hooks`)                                                 | key every account-scoped query on it                                                                                        |
| Cart (adding needs an account)                         | `useCart`, `useCartActions`, `useCartCount`, `useAddToCart` (`features/cart/hooks`)     | never price or total on the device; add buttons use `useAddToCart` (guests sign in first; `isInCart` from the server cart)  |
| Guest prompt for account-only lists                    | `SignInPrompt` (`features/auth/components`)                                             | the Cart and Wishlist tabs for guests: sign in or create an account                                                         |
| Addresses                                              | `useAddresses`, `AddressPickerSheet`, `AddressSummary` (`features/addresses`)           | phone via `normalizePakistaniMobile`; one default (database); checkout adds via `hrefs.newAddress('checkout')`              |
| Checkout and placing orders                            | `useCheckoutFlow` over `useCheckoutQuote` + `usePlaceOrder` (`features/checkout`)       | the screen only composes; amounts only from the quote; send the total shown; failures via `placeFailure`                    |
| Order history                                          | `useOrdersPage`, `useOrder`, `useOrderCounts`; `orderLabels` (`features/orders`)        | status groups come from the server; never map statuses on the device; links via `hrefs.order(id)`                           |
| Orders filter in the URL                               | `hrefs.orders(group)`; `parseStatusGroupParam` (`features/orders`)                      | `?status=<group>`; an unknown value shows every order; chips call `router.setParams`                                        |
| Non-repeatable actions                                 | `useIdempotencyKey` (`src/lib/query`)                                                   | one native UUID per screen visit, reused for every retry; never `Math.random`                                               |
| Pull-to-refresh                                        | `useRefresh` (`src/lib/query`)                                                          | `const { refreshing, refresh } = useRefresh(() => q.refetch())`; no-op offline                                              |
| Amount rows, money in rows                             | `AmountRow` (`components/ui`); `minorUnitsSchema` (`src/lib/schemas/minorUnits`)        | summaries and totals; every server amount is parsed with `minorUnitsSchema`                                                 |
| Switches                                               | `SwitchRow` (`components/ui`)                                                           | label and one-line description, announced as one switch                                                                     |
| Notification preferences                               | `useNotificationPreferences`, `useSetNotificationPreference` (`features/notifications`) | defaults when there is no row; one column per change; marketing (`offers`) is opt-in                                        |
| Quantity input                                         | `QuantityStepper` (`components/ui`)                                                     | one adjustable control for screen readers                                                                                   |
| Account-only navigation                                | `useRequireAccount` (`features/auth/hooks`)                                             | `requireAccount(routes.x)`: guests sign in first, then land on `x`                                                          |
| Product links and share links                          | `hrefs.product(slug)`; `sharePaths.product` + `createURL`                               | every `ProductTile`/`ProductRail` opens `hrefs.product`; never build paths by hand                                          |
| Variant selection                                      | `features/catalog/schemas/variantSelection.ts` (pure)                                   | selected variant in `?variant=<id>`; `resolveVariant` falls back to the best offer                                          |
| Product listings (category, search)                    | `ProductListing` (`features/catalog/components`)                                        | screens pass filters from the route; never compose toolbar, sheet and grid by hand                                          |
| Search text                                            | `normalizeSearchQuery`, `sortsFor`, `emptyFilters`, `filtersFromParams` (catalog)       | search is `filters.query` on `list_products`; never a second listing endpoint; they apply the default sort                  |
| Search input                                           | `SearchField` (`components/ui`)                                                         | `onPress` for an entry point that opens `routes.shopSearch`                                                                 |
| On-device preferences                                  | `lib/storage/deviceStore` (`deviceKeys`, `readDeviceValue(key, schema)`)                | versioned keys, Zod-validated reads, falls back to memory; never secrets (SecureStore)                                      |
| Client-only stores                                     | `createDeviceStore` / `createMemoryStore` + `useStore` (`lib/storage/createStore`)      | never hand-roll listeners or `useSyncExternalStore`; a device store saves through `deviceStore`                             |
| As-you-type values                                     | `useDebouncedValue` (`src/lib/time`)                                                    | `useDebouncedValue(query, appConfig.search.suggestDebounceMs)`                                                              |
| Delivery estimate                                      | `delivery_estimate` → `useDeliveryEstimate`; city in `buyerCity`                        | dates, fee and COD come from the server; never compute delivery dates on the client                                         |
| Recently viewed                                        | `recentlyViewed` store → `useProductCards`                                              | holds id, slug and category only; cards (prices) are always fetched fresh; cleared with recent searches when a session ends |
| Dates and counts                                       | `formatShortDate`, `formatDateRange`, `formatInteger` (`src/i18n`)                      | deterministic, from copy; never `toLocaleString` or `Intl` inline                                                           |
| Badge counts, decimals                                 | `formatBadgeCount`, `formatDecimal` (`src/i18n`)                                        | "99+" above 99 (exact count in the label); ratings and other decimals with the catalog's separators                         |
| Reduce motion                                          | `useReduceMotion` (`src/theme`)                                                         | the system setting, followed while the app is open; never read `AccessibilityInfo` inline                                   |
| Image rendition widths                                 | `appConfig.images.renditionWidths` (`src/config/images.json`)                           | the widths the seed pre-renders and the card mapping requests; the seed scripts read the same file                          |
| Revalidate on screen focus                             | `useRefetchOnFocus` (`src/lib/query`)                                                   | price and stock queries; refetches only stale data; `paginated: true` restarts a list from its first page                   |
| Directional icons in RTL                               | `flipInRtl` (`src/theme`)                                                               | `style={flipInRtl}` on chevrons and arrows                                                                                  |

## Comments

The test is whether a careful reader would get something wrong without the comment. If the name, the types or the code already say it, there is no comment.

| Write                                                                                        | Never write                                                          |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `// Written first, so a crash after the session is stored still leaves the marker behind.`   | `/** Places an order. */` above `usePlaceOrder`                      |
| `// Rounded down so a saving is never overstated.`                                           | `// Route params are untrusted input.` above `schema.safeParse(...)` |
| `/** Null once the product is no longer listed: still shown, so the buyer can remove it. */` | a bullet list of a union's members                                   |
| `// Mirrors the server's limit so the screen can explain it before the buyer types.`         | `// --- Products -----` or any divider                               |

- One line by default, two at most (lint-enforced). Longer reasoning goes into docs/ARCHITECTURE.md or an ADR.
- Prefer a better name, a type or a small function over a comment that explains unclear code.
- Prop and export JSDoc only for a contract the type cannot express (units, null meaning, side effects, who must call it).
- Never disable `comments/short`; shorten the comment instead.
- SQL follows the same rule (not linted): at most two lines on why, no banners or section titles. A migration opens with at most two lines naming what it adds and pointing to docs/DATABASE.md, which holds the contract and the security model.

## Coding standards

- **TypeScript strict** + `noUncheckedIndexedAccess`. No `any` (lint error), no `@ts-ignore`, no non-null assertions to silence nullability. Use `unknown` and validate at boundaries (Zod).
- Prettier formatting (tabs, single quotes, no semicolons, width 100): run `pnpm format`.
- Function components with named exports; route files `export { X as default }`. Small focused files; extract only for real reuse or a clear responsibility.
- Styling: `StyleSheet.create` + tokens. No hard-coded colors, sizes or spacing. Icons via `expo-symbols`; never emoji.
- Text through `AppText`; every string comes from `copy` (no literals in components, schemas or errors).
- Right-to-left safe: use `start`/`end` (`paddingStart`, `marginEnd`, `start:`), never `left`/`right`, for layout. Icons with direction must flip in RTL. Safe-area `edges` are physical and stay `left`/`right`.
- Accessibility: roles and labels on every interactive element, touch targets ≥ 48, announced errors, Dynamic Type supported.
- Naming: components/screens `PascalCase.tsx`; hooks `useThing.ts`; services `thingService.ts`; schemas `thingSchemas.ts`; routes kebab-case; SQL snake_case; policies `"<table>: <who> can <what>"`.

## State management

- **Server state → TanStack Query** via feature hooks and `queryKeys`. Never copy server data into React state or a store.
- **Session → `AuthProvider`.** **Forms → `useZodForm`.** **Local UI → `useState`.**
- Zustand is not installed. Add it only for genuinely shared client-only state, with an ADR.
- Mutations never auto-retry. Query retries only for network/timeout/rate-limit (`shouldRetry`).

## Supabase and API rules

- One Supabase client; called only from `features/*/services`, always through `throwIfError`/`unwrap`/`unwrapAs` (Zod-validated, for untyped `jsonb` results).
- Select explicit columns (never `select('*')`).
- UI shows only `AppError.userMessage` (via `getErrorMessage`), never raw backend text.
- External APIs: `createHttpClient` with a Zod `schema` on every call. No Axios.
- Never trust client-provided prices, totals, ownership, roles or stock. Compute and enforce them in the database or trusted server code.
- Schema change: new migration → pgTAP tests → `pnpm db:types` (commit the result; CI fails on drift) → docs/DATABASE.md.

## Authentication rules

- Session state comes only from `onAuthStateChange` in `AuthProvider`. Don't call other `supabase.auth.*` methods inside that callback.
- Navigation after auth events is automatic: guards (`resolveAppRoute` + `Stack.Protected`), the auth modal closing itself (`useAuthModal`) and intent resume (`useRequireAccount`). Never navigate home by hand after sign-in.
- Account-only screens open through `useRequireAccount()(href)` and sit behind `Stack.Protected guard={route === 'customer'}`.
- New app area: add to `AppRoute`, root layout guard, `APP_ROUTE_HREF`, `routes`, and tests.
- Email flows use one-time codes (`verifyOtp`), not deep links. Route params are untrusted: validate them (`useEmailParam`).
- A recovery session never reaches a role area: `resolveAppRoute` returns `recovery` until the password is set, cancelled or the session is discarded. Never navigate between reset steps by hand.

## Security requirements

- Only the **publishable** key ships. `env.ts` refuses secret/service_role keys; never weaken it. No secrets in `EXPO_PUBLIC_*`.
- Every `public` table: RLS enabled, `revoke all … from anon, authenticated`, explicit column-level grants for writes and for reads of any table other users can see (so a new column starts private), per-operation policies (owner policies `to authenticated` using `(select auth.uid())`; public catalog and delivery reads `to anon, authenticated`, select only), indexes on policy columns, pgTAP tests for allowed **and** denied cases.
- Privileged columns (roles, status, ownership, prices, stock) are never client-writable.
- `security definer` functions: `private` schema, `set search_path = ''`, fully-qualified names, execute revoked from `public, anon, authenticated`. The only exceptions are the functions pinned in `function_privileges.test.sql`: the private definer behind a trusted write, reached through a `public` invoker wrapper (ADR-029), and the lexicon reader `search_query_tokens` (ADR-034).
- Every function a client role can execute is pinned in `supabase/tests/database/function_privileges.test.sql`. New `public` functions are executable by `anon` by default. Client roles have `usage` on `private`, so a new `private` function is executable by them through `PUBLIC` until it is revoked: revoke explicitly, and add any deliberate grant to the pinned list in the same change.
- Never use `user_metadata` for authorization. Never log tokens, passwords, sessions or personal data.
- New dependencies: review install scripts; keep `allowBuilds` deny-by-default.

## Testing

- Unit-test pure logic; component-test screens (validation, loading, error states); router tests via `expo-router/testing-library`; pgTAP for every policy.
- `@testing-library/react-native` v14: `render`, `renderHook`, `fireEvent` are **async**; always `await`.
- Mock Supabase with `jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))`. No real network in Jest.
- Never report a test as passing unless it ran. If it couldn't run (e.g. no Docker), say so.

## UI review checklist

Lint and Jest cannot see layout. Before a UI change is done, check each item that applies and list in the report what still needs a device.

- **Tab screens.** Browsing screens open inside a tab's stack, so the tab bar is visible there (ADR-047). Fixed bottom actions use `BottomBar` or `Screen footer`; native tabs inset only the first scroll view (iOS), so anything else is covered by the tab bar. New shop screens go in `(home,wishlist,cart,account)` (browsing), `(account)` (account-only) or above the tabs (checkout-like flows only).
- **Modals and overflow.** Full-screen content is a route with a modal `presentation`, never an RN `Modal` inside a scrolling screen: RN routes touches through the React tree, so the screen's scroll view can claim taps inside the `Modal` (ADR-048). `SheetModal` is for short sheets only, mounted as a sibling of the screen's scroll view, never inside it (or inside `Screen scroll`). Content that can be taller or wider than its frame (photos, zoom, long text) sits in a clipped container: Fabric hit-tests unclipped overflow.
- **Modal headers.** A screen presented as `modal` or `fullScreenModal` keeps its controls in the native header (`headerLeft` with `CloseButton`), never under a safe-area view that measures itself on first layout: inside a native modal that measurement can be zero (ADR-051).
- **Text inputs.** Style text with `inputTypography`, never a `lineHeight`; check letters with descenders (g, y, p).
- **Account-only actions.** Anything that writes for a buyer goes through `useAccountAction` or `useRequireAccount`; a guest never reaches a write, and the action finishes after sign-in.
- **Listings.** Every number or option shown follows what is applied: the count comes from `count_products` (the `list_products` filters; a pgTAP test pins them equal), and the filter sheet offers only options that narrow the scope (`filterAvailability`), keeping selected ones. Unbounded server lists use `PaginatedList`, which starts a new query from the top (`listKey`); bounded lists are capped on the server.
- **Sizes and modes.** Largest Dynamic Type, a 4.7-inch phone, RTL, dark mode, offline and a slow network: nothing truncated, overlapped or unreachable, and every target at least 48 pt.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on `main`: `pnpm check` + `pnpm format:check`, then a fresh local Postgres with all migrations, `pnpm test:db` and `pnpm db:types:check`. Keep it green; never skip or weaken a step to merge. `pnpm ci:local` runs the same steps locally; run it before any change that touches `supabase/` is called done. `pnpm test:db` alone against a database that has not been reset since the last migration can pass or fail differently from CI.

## Migrations

- Create with `pnpm supabase migration new <name>`; verify locally with `pnpm db:reset` + `pnpm test:db`.
- Never edit a migration that has been applied to a shared environment.
- **Agents never apply migrations to hosted projects.** The owner runs `supabase db push`.

## Dependencies

- Add with `pnpm expo install`; verify SDK compatibility; prefer Expo modules; record the reason in docs/DECISIONS.md.
- Rejected for now: Axios, UI kits, animation libraries, Zustand (until needed), AsyncStorage for sessions. On-device preferences use `expo-sqlite/kv-store` through `lib/storage/deviceStore` only.

## Expo rules

- `ios/` and `android/` are generated (CNG) and git-ignored. Configure native behaviour in `app.json` / config plugins.
- Native libraries outside Expo Go need a development build (`pnpm expo run:ios|android` or EAS).
- EAS CLI: `pnpm dlx eas-cli@latest <command>`.

## Never

- Ship or commit a secret / service_role key, or put secrets in `EXPO_PUBLIC_*`.
- Disable RLS, write `using (true)` policies, or grant broad privileges to make something work.
- Apply migrations, commit or push.
- Add admin features or payment processing without an explicit, reviewed task.
- Duplicate a centralized concern instead of using or extending it.
- Suppress type or lint errors to pass checks.
- Edit generated native folders or applied migrations.
- Change architecture without updating docs/ARCHITECTURE.md and adding an ADR.
