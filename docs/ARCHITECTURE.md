# Architecture

## Overview

Electra's mobile app is an Expo SDK 58 / React Native 0.88 application written in strict TypeScript. It talks directly to Supabase (Auth + Postgres via PostgREST) using the publishable key. All authorization is enforced in Postgres with Row Level Security; the app is treated as an untrusted client.

```text
┌──────────────────────── Mobile app (untrusted) ────────────────────────┐
│ src/app (routes)  →  features/*/screens  →  features/*/hooks           │
│                                              │ (TanStack Query)         │
│                                              ▼                          │
│                                   features/*/services                   │
│                                              │                          │
│                     lib/supabase/client  ◄───┘   lib/api (other REST)   │
└──────────────────────────────┬─────────────────────────────────────────┘
                               │ HTTPS, publishable key + user JWT
┌──────────────────────────────▼─────────── Supabase ────────────────────┐
│ Auth (GoTrue) ──trigger──► public.profiles     RLS + column grants     │
│                            public.stores       private.* functions     │
└────────────────────────────────────────────────────────────────────────┘
```

## Layers and dependency boundaries

Every feature uses the same data flow:

```text
route (src/app) → screen → hook (TanStack Query) → service → client (Supabase | httpClient) → database / API
```

| Layer             | Path                      | May import                                           | Must not                                                       |
| ----------------- | ------------------------- | ---------------------------------------------------- | -------------------------------------------------------------- |
| Routes            | `src/app/`                | features' screens, components, config                | contain logic beyond guards (`_layout`) and the index redirect |
| Screens           | `features/<f>/screens`    | hooks, components, `lib/forms`, `lib/errors`, config | services, Supabase client, `fetch`                             |
| Hooks             | `features/<f>/hooks`      | services, `lib/query`, config                        | UI                                                             |
| Services          | `features/<f>/services`   | `lib/supabase`, `lib/api`, `lib/errors`              | React                                                          |
| UI primitives     | `components/ui`           | theme                                                | lib, features                                                  |
| Form bindings     | `components/form`         | components/ui, react-hook-form                       | features                                                       |
| Shared components | `components/shared`       | components/ui, lib                                   | features                                                       |
| Infrastructure    | `src/lib`                 | config                                               | features, components                                           |
| Config / theme    | `src/config`, `src/theme` | zod, react-native                                    | app code                                                       |

Features may use another feature's hooks and components, never its services. These boundaries are enforced by ESLint (`layering/*` rules in `eslint.config.js`), so a violation fails lint and CI. The full list of centralized building blocks (one place per concern) is in [AGENTS.md](../AGENTS.md#centralized-building-blocks).

## Feature organisation

- `features/auth`: everything identity related: screens (sign-in, sign-up, verify-email, forgot/reset password, account-issue), `AuthProvider`, `useOwnProfile`, `useAppRoute`, route resolution, the auth modal (`useAuthModal`), account-only navigation (`useRequireAccount`), Zod schemas, auth/profile services.
- `features/catalog`: home (category rail, deals, popular and new-arrival rails), the two-pane category browser and category listings with filters and sort. `catalogService` is the only code that calls the catalog functions; it validates every `jsonb` payload with Zod (`unwrapAs`) and builds image URLs for each rendition. Filters live in route params (`filtersFromParams` / `filtersToParams`), so they survive back navigation and deep links; invalid params are dropped, never sent.
- **Listings** (`ProductListing`): the one filterable, sortable grid behind category pages and search results (toolbar, applied-filter chips, filter sheet, `PaginatedList`). The toolbar has one _Sort & filter_ button (count of applied filters; the current sort is in its hint) and the product count. The count is `count_products` over the applied filters (sort aside), so it changes as filters do. The sheet offers only filters that narrow the scope, from `catalog_facets` counts (`filterAvailability`): an option some matches have and not all, a switch that keeps some matches but not all, a price range only when prices differ; selected options always stay so they can be cleared, and while counts are unknown every fixed filter is offered. A different query (filters, sort) is a new list that starts from the top (`PaginatedQuery.listKey`). Screens own only what differs: the category title and not-found state, or the search bar, correction notice, category scope chip and no-results alternatives.
- **Search** (ADR-034). The Home search field opens `SearchScreen`: recent searches (kept on the device, `recentSearches`) and curated popular searches until the buyer types; then suggestions debounced by `useDebouncedValue` (150 ms, from two characters) with the predicted part in bold, a category-scoped row and product previews. Submitting replaces the search screen with `/shop/results?q=`, so back returns to where the search began; tapping the query on results opens search again with the text. `SearchResultsScreen` keeps query, category scope, filters and sort in the route, shows "Showing results for … / Search instead for …" when typos were corrected (`exact=1` turns correction off), and on no results offers popular searches and categories. Relevance is the default sort while searching and is offered only then (`sortsFor`).
- **Product page** (`ProductScreen`, `/shop/p/[slug]`). One `get_product` call returns the whole page; `deliveryService` reads cities and `delivery_estimate`. States: skeleton, offline with nothing cached, error with retry, and "isn't available" (unknown or invalid slug, or a product withdrawn on a refetch: `get_product` returns null and the page drops the stale data, linking to the category it was last seen in). Cached data stays readable offline; a failed refresh shows an inline notice above it. Price and stock revalidate on screen focus (`useRefetchOnFocus`, 30 s stale time).
  - **Variants** (ADR-033): the selected variant is the route param `?variant=<id>`, resolved by the pure `variantSelection` module (unknown or stale ids fall back to the best offer: in stock, then cheapest, then the seller's order). Values that are out of stock or not sold with the other choices stay visible, dashed and announced as unavailable; tapping one selects the closest match and says what changed.
  - **Delivery** (ADR-033): the buyer's city is a device store (`buyerCity`, `createDeviceStore`); dates, fee and COD come from `delivery_estimate`, and checkout's quote prices delivery with the same function.
  - **Gallery**: paged `RemoteImage`s with a counter and dots; tapping opens the photos route (`/shop/p/[slug]/photos?variant=&photo=`, a native full-screen modal above the tabs; ADR-048), which reads the product from the cache and shows `ImageViewer` with the 1280 px renditions. Pinch, pan and double-tap zoom on both platforms (`ZoomableView`: `react-native-gesture-handler` 3 + Reanimated, on the UI thread; paging pauses while zoomed). `GestureHandlerRootView` wraps the app once (`AppProviders`).
  - Reviews show only the aggregate rating until verified-purchase reviews exist.
- **Recently viewed** (`recentlyViewed`): the last 20 products viewed (id, slug and category, never a price), shown as a Home rail through `product_cards`, which returns current prices and drops anything no longer listed. Device-only, kept across launches (ADR-035).
- `features/wishlist` (ADR-036): `WishlistButton` (the heart on listing tiles and the product page; optimistic through `useToggleWishlist`, mutations serialised in one scope and redrawn by `createPendingChanges` like the cart, so a refused change undoes only itself; failures are explained in a native alert), `useWishlistIds` (saved ids for every heart, keyed by user id), and `WishlistScreen` (the Wishlist tab, `/shop/wishlist`, ADR-040: guests see a sign-in state and never request data, customers get an infinite list with "price dropped" notes, `WishlistItemActions` per item and withdrawn items shown with Remove). Product cards are mapped by the catalog's pure `productMapping` (no cross-feature service import).
- `features/cart` (ADR-037): one `useCart` for both carts: customers read `get_cart`; guests keep lines on the device (`guestCart`, ids and quantities only) priced by `quote_cart`; the buyer's delivery city adds the fee and total. `useCartActions` adds and changes lines (customer changes run in order and the returned priced cart replaces the cache; quantity changes show at once while totals read "Updating"). Changes to one cart that overlap are drawn from the last cart the server accepted plus every change still on its way, so an earlier answer never undoes a later change on screen and a failure falls back to the accepted cart, not a stale snapshot. `useGuestCartMerge` (root) moves a guest's lines into the account at sign-in. `useCartCount` drives the Cart tab badge without extra requests for guests. `CartScreen` groups lines by seller, explains reduced, out-of-stock, unavailable and price-changed lines, and shows a server-computed summary. The product page has a pinned Add to cart. Adding needs an account (ADR-046): guests sign in first and the add finishes afterwards; a variant reads as added when the server cart holds it (`useCartVariantIds`). Fixed bottom actions on a tab screen sit in `BottomBar`, because native tabs inset only a screen's first scroll view on iOS.
- `features/addresses`: the address book (`/shop/addresses`, `/shop/addresses/new`, `/shop/addresses/[id]`, all guarded `route === 'customer'`). `useAddresses` (keyed by user id) and `useSaveAddress`/`useDeleteAddress`/`useMakeDefaultAddress`; the list shows the default first, sets a default, edits and deletes after confirmation. `AddressFormScreen` uses `useZodForm` with `addressFormSchema`, which accepts local phone formats (`0300 1234567`, `+92 300…`) and normalises them to E.164 before validation; the city is chosen with `CityField` (the catalog's cities). `AddressPickerSheet` and `AddressSummary` are shared with checkout. The database keeps exactly one default (ADR-038).
- `features/checkout` (ADR-038): `CheckoutScreen` (`/shop/checkout`) is one page (deliver to, delivery per package, cash on delivery, review items, a pinned "Place order · Rs total") and only composes. `useCheckoutFlow` owns the flow: which address is quoted (chosen, else default, else the first served; one added through `hrefs.newAddress('checkout')` is selected on return), the quote (`useCheckoutQuote`, always revalidated), placing (`usePlaceOrder`, in the cart's mutation scope, one idempotency key per visit from `useOrderKey`) and "Update order" for lines that cannot be ordered as they are. `placeFailure` turns refusals into what the screen shows; `unconfirmedOrder` remembers a request whose outcome is unknown so a retry or a return reuses its key. `OrderPlacedScreen` (`/shop/order-placed/[id]`) shows the placed checkout from the cache or `get_checkout`. Error codes, idempotency and the unknown-outcome rules: ADR-038 and DATABASE.md → Checkout and orders.
  - **Merge before checkout.** A guest who signs in at checkout has a device cart that `useGuestCartMerge` moves into the account asynchronously, while the account intent opens checkout. `useGuestCartMergeState` reports the merge as pending (or failed, with retry), and checkout neither quotes nor places until it is done, so the buyer never sees or orders a cart without their guest lines. A failed merge (e.g. offline at sign-in) retries on reconnect, on return to the foreground, on pull-to-refresh or from the Cart tab's notice; until it succeeds the Cart tab says the items are waiting and the badge still counts them. The merge state belongs to one account: another account starts afresh, and a result arriving after sign-out is never written to the cache (the same guard applies to cart changes). Device lines still waiting when a signed-in session ends (a merge that never succeeded) are discarded (`useOnSignOut` → `clearGuestCart`, ADR-035), so they can never join the next account that signs in on the phone.
  - **Session expiry.** If the session ends on checkout, the guard removes the screen and `useSessionEndResume` (root, allow-list `[routes.shopCheckout]`) asks the buyer to sign in and brings them back; the server cart is untouched.
- `features/orders` (ADR-041): read-only order history. `OrdersScreen` (`/shop/orders`) is a `PaginatedList` of `OrderRow`s (largest line's thumbnail and title, store, number, status badge, units, cash amount, arrival window or placed date) under single-choice chips for All and the four status groups, each with its count from `order_counts`; each group has its own empty state. The chosen group lives in the URL (`?status=on_the_way`, built with `hrefs.orders(group)`): `parseStatusGroupParam` validates it against the status groups and anything else shows every order, and a chip updates it with `router.setParams`, so the Account tab's shortcuts open a group directly. `OrderDetailScreen` (`/shop/orders/[id]`, id validated with `z.uuid()`) shows the status timeline, items, delivery address and dates, and the payment summary; an unknown or another buyer's order shows "Order not found". `orderService` is the only caller of `list_orders`, `get_order` and `order_counts`; every query is keyed by user id under `queryKeys.orders`, and placing an order invalidates the buyer's `orders` keys. The list revalidates on screen focus from its first page (`useRefetchOnFocus(key, { paginated: true })`), and the counts on focus. `useLatestActiveOrder` (the Account tab's card) asks only while the counts show an order in progress: `getLatestActiveOrder` reads the first row of `list_orders` for _On the way_ and for _Processing_ (`p_limit` 1 each, no new SQL) and keeps the later placement day, the order on its way on a tie. The order confirmation links to the order (one package) or to the history (several).
- `features/account`: the Account tab hub, and the Profile and Security screens (ADR-042).
  - **Hub, customer** (`AccountScreen`, built from `SettingsSection` + `SettingsRow`): `AccountHeader` (initials from the full name or email, the name or an _Add your name_ link to Profile, the email); `OrdersSummary` (_My orders_ with _See all_, a shortcut per status group with its count from `useOrderCounts`, opening `hrefs.orders(group)`, and the latest order in progress as an `OrderRow`); Shopping (Wishlist with the saved count from `useWishlistIds`, Addresses); Settings (Profile, Security, Notifications, Delivery city: the device's `buyerCity`, changed in `BuyerCityPickerSheet`); Help & legal; Sign out; the app version (`expo-constants`).
  - **Hub, guest:** Sign in, Create account, what an account gives, Help & legal, _Sell on Electra_ (vendor sign-up), the app version.
  - **Help & legal** (`HelpAndLegal`): Help centre, Terms, Privacy and Returns policy from `appConfig.support.urls`, each `null` until the owner publishes the page; a row appears only once its URL is set (a test requires `https:`), opens with `Linking.openURL`, and a failure shows mapped copy. With no URL set the section is hidden. Their data access stays in `features/auth` (identity is one feature): `profileService.updateOwnFullName` behind `useUpdateProfile`, and `authService.changePassword` / `signOutOtherSessions` / `deleteAccount` behind `useChangePassword` / `useSignOutOtherSessions` / `useDeleteAccount`.
  - **Profile** (`/shop/account/profile`): edits the full name only (`profileFormSchema`: trimmed, 1 to 100 characters, the database check). The email is shown read-only. A save writes the returned row into `queryKeys.profile.own(id)`, so the greeting and the account header change at once.
  - **Security** (`/shop/account/security`): _Change password_ (current, new and confirmation, `changePasswordFormSchema` with the shared new-password rules and the live `PasswordRequirements`). `updateUser({ password, current_password })` keeps this session (`USER_UPDATED`), then `signOut({ scope: 'others' })` ends every other session, best effort: the notice says whether it worked, and the form clears. _Forgot password?_ opens the reset flow for the signed-in email (below). _Sign out other devices_ asks for confirmation, then `signOut({ scope: 'others' })`; it emits no auth event, so this device carries on unchanged. Every submit goes through `useSingleFlight`.
  - **Delete account** (`/shop/account/delete`, from the bottom of Security; ADR-043): says what is deleted (sign-in, profile, addresses, cart, wishlist, and this device's searches and recently viewed products) and what is kept (past orders without name, phone or street), and that it cannot be undone. The delete button (`Button variant='danger'`) stays disabled until the buyer types the confirmation word from copy (`deleteAccountFormSchema` / `isDeleteConfirmation`), and the press goes through `useSingleFlight`. `authService.deleteAccount` calls `rpc('delete_account')` and then `signOut({ scope: 'local' })` (tried twice, never failing the deletion, which has already happened); `SIGNED_OUT` then clears the query cache, browsing history and guest-cart leftovers through `useOnSignOut`, exactly as a normal sign-out, and the customer guard replaces the screen with the shop. `EL013` (an order still in progress) shows its message and a link to My orders. If the device could not be signed out, the session fails its next refresh, because its user and refresh tokens are gone, and signs out then.
  - The routes sit in `shop/(tabs)/(account)/account/`, next to the tab's own `account.tsx` (which owns `/shop/account`), inside the Account stack's customer-only `Stack.Protected`.
- `features/notifications` (ADR-044): notification preferences stored on the account; nothing sends notifications yet. `NotificationsScreen` (`/shop/account/notifications`, customer-only, opened from the Account tab) shows three `SwitchRow`s (order updates, price drops, offers), says that the app does not send notifications yet and that order updates always appear in My orders, and has _Open phone settings_ (`Linking.openSettings()`). `notificationPreferencesService` reads the caller's row (the defaults when there is none) and upserts one column per change, returning every stored choice. `useNotificationPreferences` is keyed by `queryKeys.notifications.preferences(userId)`; `useSetNotificationPreference` moves the switch at once and runs changes one after another in one mutation scope, drawn with `createPendingChanges` like the cart and wishlist: each answer becomes the last accepted value, a failure drops only its own change, and an answer that arrives after sign-out never reaches the cache (`useIsCurrentCustomer`). It lives in its own feature, not `account` (screens only) or `auth` (identity), because the push work that will read these choices and register devices belongs with them.
- `features/vendor`: placeholder home screen.

Folders are created when they have content; there are no empty placeholder directories.

## Navigation

Routes (Expo Router, `src/app/`):

| Path                                                                                                                    | File                                                                                                  | Shown when                             |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `/`                                                                                                                     | `index.tsx`                                                                                           | always (redirect hub)                  |
| `/shop`, `/shop/wishlist`, `/shop/cart`, `/shop/account` (tab roots)                                                    | `shop/(tabs)/(home)/index.tsx`, `(wishlist)/wishlist.tsx`, `(cart)/cart.tsx`, `(account)/account.tsx` | `guest`, `resolving`, `customer`       |
| `/shop/categories`, `/shop/c/[slug]`, `/shop/p/[slug]?variant=`, `/shop/search?q=`, `/shop/results?q=&category=&exact=` | `shop/(tabs)/(home,wishlist,cart,account)/*` (one copy per tab; opens in the current tab)             | `guest`, `resolving`, `customer`       |
| `/shop/orders`, `/shop/orders/[id]`, `/shop/addresses`, `/shop/account/…` (profile, security, notifications, delete)    | `shop/(tabs)/(account)/*` (Account tab, `Stack.Protected`)                                            | `customer`                             |
| `/shop/p/[slug]/photos?variant=&photo=` (full-screen photos)                                                            | `shop/p/[slug]/photos.tsx` (native full-screen modal above the tabs)                                  | `guest`, `resolving`, `customer`       |
| `/shop/checkout`, `/shop/order-placed/[id]`, `/shop/addresses/new`, `/shop/addresses/[id]` (modals)                     | `shop/*` (above the tabs, `Stack.Protected`)                                                          | `customer`                             |
| `/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password`, `/reset-password`                                          | `(auth)/*` (modal over shop)                                                                          | `guest` (closes itself once signed in) |
| `/new-password`                                                                                                         | `(recovery)/new-password.tsx`                                                                         | `recovery`                             |
| `/vendor`                                                                                                               | `vendor/index.tsx`                                                                                    | `vendor`                               |
| `/account-issue`                                                                                                        | `account-issue.tsx`                                                                                   | `account_issue`                        |

The shop is a stack (`shop/_layout.tsx`, anchored on `(tabs)` so deep links always have the tabs underneath) holding native tabs (`expo-router/native-tabs`): Home, Wishlist, Cart, Account (ADR-047). Each tab has its own stack (`(home,wishlist,cart,account)/_layout.tsx`, one anchor per group), so the tab bar stays while browsing and each tab keeps its history. Browsing screens exist once per tab and open in the tab the buyer is in (Expo Router prefers the copy closest to the current route). Orders, addresses and account settings exist only in the Account tab, so a link to them from anywhere opens there. Checkout, order confirmation and the address forms sit on the shop stack above the tabs, which is the only place the tab bar hides. A guest's link to an Account-tab screen lands on the Account tab's sign-in prompt. `shop/` and `vendor/` are real URL segments (not groups) so each area's screens have unambiguous paths.

### Route protection

1. `useAppRoute()` combines auth status, the password-recovery phase and the profile query into one `AppRoute` via the pure function `resolveAppRoute`:

   | Route           | When                                                     |
   | --------------- | -------------------------------------------------------- |
   | `loading`       | session or an unfinished reset still being resolved      |
   | `guest`         | signed out (or a reset code being verified)              |
   | `resolving`     | signed in, profile (role) not loaded yet                 |
   | `recovery`      | recovery session awaiting a new password (checked first) |
   | `customer`      | customer profile                                         |
   | `vendor`        | vendor profile                                           |
   | `account_issue` | profile missing or failed to load                        |

2. The root `Stack` guards each area with `Stack.Protected`. The shop and the auth modal are enabled for `guest | resolving | customer` (`canBrowseShop`), so signing in or out never tears down the screen a buyer is on. Recovery, vendor and account-issue are exclusive.
3. In SDK 58 a failing guard keeps the route registered; if it is the focused screen it is replaced by the navigator's fallback (the anchor, `index`, declared with `unstable_settings.anchor` in the root layout), and its history entries are removed. `index` renders `<Redirect href={APP_ROUTE_HREF[route]}>` (or a spinner while `loading`/`resolving`). Because the guards and the redirect read the same value, the destination is always enabled: no loops.
4. **Auth modal.** `(auth)` is presented as a modal over the shop. A cold-start link straight to an auth screen opens it over the anchor (`index`), so it is still a modal; closing it reveals `index`, which redirects to the shop. Its first screen has a close button; `useAuthModal` (called only by `(auth)/_layout.tsx`) closes it once the route becomes `resolving` or `customer`, so the buyer is back where they were. The exception is a modal opened by a signed-in customer on `/forgot-password` or `/reset-password` (from Security): it stays open, decided once when it mounts, so a guest's modal still closes on sign-in. A vendor, recovery or account-issue outcome is handled by the guards above.
5. **Account-only actions.** Screens call `useRequireAccount()(href)`; actions call `useAccountAction()(action, run)`. Customers go straight on; guests get the sign-in modal and an in-memory intent: a typed in-app `Href`, or an allow-listed action (`AccountAction`: `saveToWishlist` and `addToCart`), with a 15-minute TTL. When the route becomes `customer`, `useAccountIntentResume` (root) opens the route or runs the action through the handler the root layout supplies for each action type (so `auth` does not depend on the features whose actions it resumes); a vendor, recovery or account-issue outcome, or closing the modal while still a guest, discards it. Account-only shop screens are additionally wrapped in `Stack.Protected guard={route === 'customer'}`.
6. While `route` is `loading` or `resolving`, the native splash stays visible (capped at 6 s, after which `index` shows a spinner).

These guards are **UX only**. A user who bypassed them would still be limited by RLS.

## Authentication lifecycle

```text
App start
  └─ supabase client created (module load); session read from SecureStore
  └─ AuthProvider subscribes to onAuthStateChange      status = initializing
       └─ INITIAL_SESSION(session | null)              status = signed_in | signed_out
            └─ signed_in → useOwnProfile query          route = resolving
                 ├─ profile.customer → /shop
                 ├─ profile.vendor   → /vendor
                 ├─ null / error     → /account-issue (retry, sign out)
            └─ signed_out → /shop (guest)
```

- **Sign-up**: `signUp` with `{ full_name, account_type }` metadata → DB trigger creates the profile. With email confirmation on, no session is returned → `/verify-email`, where the 6-digit code is exchanged via `verifyOtp({ type: 'email' })` → `SIGNED_IN`.
- **Duplicate sign-up** (owner decision, ADR-028): a **verified** email gets `user_already_exists` → "An account with this email already exists" with _Sign in_ and _Reset password_, which open those screens with the email prefilled (validated by `useEmailParam`). A registered but **unverified** email gets a normal response and a fresh code, so it continues to `/verify-email` (both verified locally on GoTrue v2.199.0).
- **Sign-in**: from the Account tab or an account-only action, in the auth modal. `signInWithPassword` → `SIGNED_IN` → the modal closes and any pending account intent resumes. `email_not_confirmed` offers a jump to code entry.
- **Password reset** (three steps, see below): `/forgot-password` → `/reset-password` (code) → `/new-password`.
- **Code entry**: both code screens are `CodeEntryForm`: one `OtpInput` (a single hidden `TextInput` drawn as 6 cells, AutoFill hint `one-time-code` on iOS and `email-otp` on Android), auto-submit on the last digit through `useSingleFlight`, and a button fallback. A rejected code clears the cells and keeps focus; network and rate-limit failures keep the digits for a retry.
- **Resend**: `ResendCode` + `useCodeResend`. A cooldown (`appConfig.auth.resendCooldownMs`, 60 s, the same as Supabase's per-user email interval) starts after sign-up, the reset request and every resend. It is stored as a wall-clock window per `purpose:email` in an in-memory store (`codeCooldowns`), so it survives backgrounding, remounts and navigating away. A server rate limit restarts it with a 5-minute backoff.
- **Session refresh**: `autoRefreshToken` + an `AppState` listener that starts/stops refresh on foreground/background.
- **Expiry/revocation**: a failed refresh emits `SIGNED_OUT` → the buyer stays in the shop as a guest (account-only screens are replaced by the tabs); the query cache is cleared.
- **Sign-out**: `signOut({ scope: 'local' })` (this device only) → `SIGNED_OUT`.
- **Account deletion**: `rpc('delete_account')` (server deletes the user, its sessions and refresh tokens) → the same local sign-out → `SIGNED_OUT`.

The `onAuthStateChange` callback is synchronous and calls no other auth methods (avoids a documented deadlock).

### Password reset state machine

`AuthProvider` keeps a `recovery` phase (`navigation/recoveryMachine.ts`) in the same pure reducer as the session (`navigation/authState.ts`), so a recovery session and its phase always change in one update.

```text
              VERIFY_STARTED (marker written first)
   idle ──────────────────────────────────▶ verifying ── VERIFY_FAILED ──▶ idle
    ▲                                            │ PASSWORD_RECOVERY (auth event)
    │  PASSWORD_UPDATED / CANCELLED /            ▼
    └── SESSION_FAILED / SIGNED_OUT ──── awaiting_password ◀─┐ fixable update error
                                                 └───────────┘
   cold start: session + marker ──▶ stale ── cancelRecovery() ──▶ SIGNED_OUT ──▶ idle
```

| Phase               | Route      | Meaning                                                                    |
| ------------------- | ---------- | -------------------------------------------------------------------------- |
| `idle`              | normal     | no reset in progress                                                       |
| `verifying`         | `auth`     | code being checked; a session may appear before `verifyOtp` returns        |
| `awaiting_password` | `recovery` | recovery session held; only `/new-password` is reachable                   |
| `stale`             | `loading`  | a previous run left a recovery unfinished; the session is being signed out |

- **Marker.** `verifyRecoveryCode` writes `electra.auth.recovery-pending` to SecureStore _before_ `verifyOtp`, and `updatePassword` / `cancelRecovery` clear it, as does any signed-out state with no reset in progress (for example a recovery session revoked by the server). `AuthProvider` stays `initializing` until both `INITIAL_SESSION` and the marker are known; a session plus a marker means an unfinished reset and is signed out. The JWT `amr` claim can't be used for this: verified locally (GoTrue v2.199.0), a recovery session records `otp`, the same as any code sign-in, and keeps it across refreshes and the password change.
- **Started while signed in** (Security → _Forgot password?_). `useRecoveryEmail` locks both reset screens to the session's email (no editable field, no _Use a different email_), so a code for another account can never replace this session without a sign-out. The machine is unchanged: `verifying` makes the route `guest`, so the account-only screen under the modal goes away; a wrong code returns to `customer` and the modal stays open; `PASSWORD_RECOVERY` replaces this device's session with the recovery session and confines it to `/new-password`; success signs out every other session (including this device's earlier one) and lands on the shop. _Cancel reset_ signs out, because the earlier session was already replaced.
- **Step 3 outcomes.** Success clears the marker, signs out other sessions (best effort), and the guards take the user home. Validation, network and rate-limit errors stay on step 3. Authentication errors (expired or rejected session, reauthentication needed) discard the recovery session. _Cancel reset_ signs out. The recovery stack has no back button or swipe-back.

## State management

| Kind                      | Tool                                                         | Where                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session                   | React context                                                | `AuthProvider`                                                                                                                                                                                            |
| Server data               | TanStack Query                                               | feature hooks (`useOwnProfile`)                                                                                                                                                                           |
| Forms                     | react-hook-form + Zod                                        | screens                                                                                                                                                                                                   |
| Local UI                  | `useState`                                                   | components                                                                                                                                                                                                |
| Session-only client state | `createMemoryStore` + `useStore` (`lib/storage/createStore`) | `codeCooldowns`, `guestCartMerge` (in memory)                                                                                                                                                             |
| Idempotency keys          | `useIdempotencyKey` (`lib/query`)                            | one native UUID v4 per screen visit (checkout), or the key of an attempt whose outcome is unknown; reused for every retry                                                                                 |
| Device preferences        | `createDeviceStore` over `lib/storage/deviceStore`           | `buyerCity`, `recentlyViewed`, `recentSearches`, `guestCart`: read once at startup (validated), written on change; history and leftover guest lines cleared when a session ends (`useOnSignOut`, ADR-035) |

Query defaults (`lib/query/queryClient.ts`): retries only for network/timeout/rate-limit errors (max 2), mutations never retry, 30 s stale time. App foregrounding is wired to TanStack's `focusManager`.

## API communication

- **Supabase**: only through `lib/supabase/client.ts`, only from services, and every response goes through `throwIfError` / `unwrap` (`lib/supabase/result.ts`) so failures always surface as `AppError`. The client's `fetch` uses `fetchWithTimeout` (`appConfig.network.supabaseTimeoutMs`) so a hung connection fails instead of spinning.
- **Other REST APIs**: `createHttpClient({ baseUrl, defaultHeaders, getAccessToken, timeoutMs })`: JSON in/out, query params, bearer auth, caller `AbortSignal` + timeout, HTTP status → `AppError` kind. A response is typed only when a `schema` validates it at runtime; without one the result is `unknown`, so unchecked casts are impossible. Unused by product code today; the first external integration starts from this tested base.
- **Hooks**: reads are `useQuery` with keys from `lib/query/queryKeys.ts`; writes are `useMutation`. Retry policy and stale times come from `appConfig`.

## Pagination

One contract for every paginated list (ADR-030).

**Server.** Each paginated read is a `public` RPC, `security invoker` so RLS applies:

- Parameters `p_cursor text default null` and `p_limit int default 20`; the limit is clamped to 1–50 (`appConfig.pagination.maxPageSize` mirrors it).
- Returns `jsonb` `{ "items": [...], "next_cursor": text | null }`.
- Ordered by a keyset ending in a unique column (`…, id`), so rows are never skipped or repeated as data changes. It fetches `limit + 1` rows to know whether more exist; no count queries.
- The cursor is opaque (versioned, encoded by the server). A malformed cursor, or one from another sort, raises SQLSTATE `EL100`.
- Relevance-ranked search is the only exception to keyset: its cursor encodes an offset, capped at 400 rows.

**Client.**

| Layer   | Building block                                           | Responsibility                                                                                                                                                                                         |
| ------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Service | `pageSchema(itemSchema)` (`lib/query/page.ts`)           | validates the envelope (≤ max page size), maps it to `Page<T>`; the cursor stays a branded opaque string                                                                                               |
| Hook    | `usePaginatedQuery({ queryKey, fetchPage, getItemKey })` | the only pagination state machine: first page, next page, de-duplication by key, pull-to-refresh from the first page, offline pause, `EL100` restart, separate first-page / refresh / next-page errors |
| Screen  | `PaginatedList` (`components/shared`)                    | FlashList rendering of every state: skeleton, offline, error with retry, empty, refresh notice, footer (spinner, retry)                                                                                |

A stale list is never re-walked page by page: on remount, focus or reconnect `usePaginatedQuery` keeps only the first page and refetches it (TanStack's default would send one request per loaded page). A list that also revalidates when its screen regains focus uses `useRefetchOnFocus(key, { paginated: true })`, which restarts it the same way.

Every paginated list loads the next page as the buyer nears the end.

Numbered page navigation is not used in the app. Short previews (top reviews on a product page, home rails) are fixed-size queries, not paginated.

## Error handling

One pipeline for every failure:

1. Services convert Supabase errors with `throwIfError`/`unwrap`; `httpClient` throws `AppError` directly.
2. `toAppError(unknown)` maps Supabase Auth codes, Postgrest codes (`42501` → authorization), fetch `TypeError`s (→ network) and anything else (→ unexpected) to `AppError { kind, userMessage, code, status, cause }`.
3. All user-facing error copy lives in the copy catalog (`copy.errors` in `src/i18n/en.ts`).
4. UI renders `getErrorMessage(error)` via `InlineMessage` (forms), `ErrorState` (screens) or `QueryStateView` (query-backed views). Raw backend text is never shown.
5. Logging is centralized: TanStack's `QueryCache`/`MutationCache` `onError` reports only `unexpected`/`database` errors through `logger`, with the request named by `queryKeyLabel` (the key's fixed segments such as `orders.latest-active`, never its ids or search text; `mutation` for an unkeyed mutation) and, for PostgREST errors, the response's HTTP status; `RootErrorBoundary` catches render crashes. `setErrorReporter` is the single hook for Sentry.

## Forms

Every form is created with `useZodForm(schema, { defaultValues })` (`lib/forms`): Zod resolver, `onTouched` validation, and `submit(onValid)`, which validates and passes only parsed values. Fields bind through `components/form` (`FormTextField`, `FormEmailField`, `FormPasswordField purpose='current' | 'new'`, `FormOtpField`), which own keyboard types, autofill and autocomplete hints. Schemas live in `features/<f>/schemas` and are the client mirror of server rules.

## Loading and empty states

- Full screen: `LoadingView`. Startup: native splash until the route is resolved.
- Query-backed views: `QueryStateView`: content once there is data (kept, with a notice, when a refresh fails); otherwise a skeleton (`skeleton` slot) or spinner while loading, an offline state while the request is paused, or an error with retry. `inline` gives compact error and offline notices for a section inside a screen (the delivery card); `frame` lays out those states when the content brings its own full-screen layout (the product page). It takes any `QueryState` (`lib/query/queryState.ts`), so composed hooks such as `useCart` use it too. `PaginatedList` shares its offline and skeleton placeholders.
- Pull-to-refresh: `useRefresh(refetch)` (`lib/query`) owns the refreshing flag and does nothing offline, so the spinner never hangs.
- Actions: `Button loading` (disables and shows a spinner).
- Error screens: `ErrorState`; empty/placeholder screens: `EmptyState`.

## Copy, localisation and RTL

All user-visible text (screens, validation messages, errors, accessibility labels) lives in one typed catalog, `src/i18n/en.ts`, exposed as `copy`; placeholders are filled with `formatMessage(template, values)`. Adding a language means adding another `Messages` catalog (the type forces every key to exist) and selecting it in `src/i18n/index.ts` from the device locale, which needs `expo-localization`, not yet installed. Layout uses logical `start`/`end` properties so right-to-left languages such as Urdu mirror correctly; `AppText` offers no physical left/right alignment. Icons that point along the reading direction (chevrons) take `style={flipInRtl}`. Dates and counts are formatted by `formatShortDate` / `formatDateRange` / `formatInteger` from copy, like money, so iOS and Android agree; server dates are calendar days in Pakistan time and are never shifted by the device's time zone.

## Connectivity

`connectQueryLifecycle` (`lib/query/appLifecycle.ts`) connects TanStack Query to the device: `AppState` drives refetch-on-foreground, and NetInfo drives `onlineManager`. Offline, queries pause and resume automatically on reconnect; mutations use `networkMode: 'always'` so writes fail immediately with the network error instead of silently replaying later. `OfflineBanner` (root layout) tells the user they are offline. Unknown connectivity counts as online so requests are never blocked by a missing signal.

## Design system

`src/theme/tokens.ts` defines light/dark colors (WCAG AA text contrast), a 4-pt spacing scale, radii, a system-font type scale, layout constants (48-pt touch targets, 52-pt controls, 480-pt max content width) and `boxShadow` shadows. `useTheme()` selects colors from the OS color scheme; `useThemedStyles(factory)` memoises themed StyleSheets. Primitives: `AppText`, `Button`, `IconButton`, `Chip`, `Badge`, `Price`, `Skeleton`, `SettingsSection` + `SettingsRow` (titled groups of pressable rows: icon, label, optional value, chevron or outward arrow for links), `SearchField` (an input, or a field-shaped button that opens search), `TextField`, `PasswordField`, `Screen` (safe area + keyboard avoidance + max width), `LoadingView`, `InlineMessage`, `EmptyState`, `ErrorState`. Icons are SF Symbols / Material Symbols via `expo-symbols`. Status colours include `warning`/`warningSubtle` (low stock, price changes, ratings), AA-checked in both schemes.

Money is always an integer in minor units plus a currency code. `formatMoney(minor, currency)` (`src/i18n`) is the only formatter: deterministic grouping from the copy catalog ("Rs 124,999"), not the JavaScript engine's locale data, so iOS and Android always match. `Price` displays server prices with an optional compare-at price; `discountPercent` rounds down so a saving is never overstated.

## Startup and providers

`_layout.tsx`: `SplashScreen.preventAutoHideAsync()` at module load → `AppProviders` (QueryClientProvider → AuthProvider) → `RootNavigator` (theme, status bar, guarded Stack). No custom fonts are loaded (system fonts), so there is no font-loading gate.

## Security boundaries

See [SECURITY.md](SECURITY.md). In short: the device holds only the publishable key and the user's own session; everything else is enforced by RLS, column grants and the `security definer` sign-up trigger.
