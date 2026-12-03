# Security

This document describes the security model as implemented. It does not claim the app is "secure"; it states what is enforced, where, and what remains open.

## Threat model

| Actor                         | Capability                                                                                       | Primary defences                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Anonymous internet user       | Calls Supabase APIs with the publishable key (extractable from the app)                          | No `anon` grants on app tables; RLS; Auth rate limits                  |
| Authenticated customer/vendor | Holds a valid JWT; can call any API directly, bypassing the UI; can tamper with sign-up metadata | RLS scoped to `auth.uid()`; column-level grants; trigger sanitisation  |
| Attacker with app binary      | Reads all bundled code and `EXPO_PUBLIC_*` values                                                | Only the publishable key is bundled; startup check rejects secret keys |
| Attacker with device access   | Reads app storage                                                                                | Session in Keychain/Keystore via SecureStore                           |
| Network attacker              | Observes/modifies traffic                                                                        | HTTPS (Supabase); platform TLS validation                              |
| Account enumerator            | Probes sign-up/reset to learn registered emails                                                  | Uniform responses on sign-up and reset                                 |

Out of scope today: payments, admin tooling, file uploads (not implemented).

## Trust boundaries

1. **App ↔ Supabase.** Everything from the app is untrusted: role choice, names, IDs, any future prices or quantities. The database decides.
2. **`auth.users` ↔ `public.profiles`.** User metadata crosses here via a `security definer` trigger that sanitises rather than trusts.
3. **Client roles ↔ service role.** Privileged changes (account type, store status) require the service role, which never exists in the app.

## Authentication

- Supabase Auth, email + password. Email confirmation is required (`enable_confirmations = true`).
- Password policy enforced server-side: ≥ 8 chars, letters and digits (`supabase/config.toml`; must be mirrored in the hosted dashboard). Client Zod rules mirror it for UX only. Max 72 chars (bcrypt limit).
- Email verification and password reset use **single-use 6-digit codes** (`verifyOtp`) with a **15-minute** expiry (`src/config/otp.json`, enforced against `config.toml` and the email templates by a test; the hosted value is set in the dashboard). No deep-link token handling, so there are no tokens in URLs or app links to intercept. Supabase returns `otp_expired` for both wrong and expired codes, so the app can't reveal which.
- **Password reset confinement.** A recovery session maps to the `recovery` route area, where only `/new-password` exists; it can never reach the customer or vendor areas, and `/new-password` is unreachable without one (deep links and stale params redirect). A SecureStore marker written before `verifyOtp` lets a cold start detect an unfinished reset and sign that session out. A failed update stays on step 3 only for fixable errors; a session the server rejects is discarded. After a successful reset all other sessions are signed out (`signOut({ scope: 'others' })`, best effort).
- Password change requires the current password (`require_current_password = true`; the server answers `current_password_required` / `current_password_invalid`). Supabase exempts every session created by an emailed code (sign-up verification as well as password recovery), because it treats code sign-ins as recovery sessions (see Known limitations). `secure_password_change` is off: it would demand an emailed reauthentication nonce from any session older than 24 hours, which is nearly every mobile session (ADR-042). If it is ever turned back on, a long-lived session gets `reauthentication_needed`, shown as "sign out and sign in again, then change your password" (a fresh session passes), and a recovery session that hits it is discarded.
- A successful password change (in Security or at reset step 3) keeps this session and signs out every other session (`signOut({ scope: 'others' })`, best effort; Security says when it failed). _Sign out other devices_ does the same on demand after a confirmation.
- A signed-in user can reset only their own password from the app: both reset screens take the email from the session, not from the route.
- **Rate limits (server-enforced; the app mirrors them for UX only).** Supabase defaults ([docs](https://supabase.com/docs/guides/auth/rate-limits)): one email per address per 60 s (`auth.email.max_frequency`); 2 emails per hour project-wide with the built-in sender (custom SMTP required; `auth.rate_limit.email_sent`); `/signup`, `/recover`, `/resend`: 30 requests per 5 min per IP; `/verify`: 30 per 5 min per IP (`auth.rate_limit.token_verifications`). Hosted values: **Authentication → Rate Limits**. The client cooldown is 60 s, then 5 min after any 429 (`over_email_send_rate_limit`, `over_request_rate_limit`).
- **Brute force.** 10⁶ codes; at 30 verifications per 5 minutes per IP, one IP gets about 90 guesses per 15-minute code (≈0.009%). Verified locally: five wrong codes do not lock the code (the correct one still works), so the per-IP limit and the expiry are the only bounds and distributed guessing is a residual risk (see Known limitations). Codes are single-use.
- Resend and reset requests look the same whether or not the email exists: same copy, same cooldown.
- **Sign-up discloses verified accounts (owner decision, ADR-028).** Signing up with a verified email says the account exists, so registered emails can be discovered, bounded only by Supabase's sign-up limit (30 per 5 minutes per IP). Reset requests and resends still answer `200` for known and unknown emails alike (verified locally). Mitigation planned: CAPTCHA on sign-up.
- Sessions: access JWT (1 h) + rotating refresh token (`enable_refresh_token_rotation`). Refresh runs only while the app is foregrounded. A failed refresh signs the user out.
- Sign-out is device-local (`scope: 'local'`). _Sign out other devices_ (Security) uses `scope: 'others'`.

## Authorization

- **Frontend route guards are UX, not security.**
- **RLS** on every `public` table; policies are explicit and per operation. Owner policies are `to authenticated` and keyed to `(select auth.uid())`; the public catalog and delivery read policies are `to anon, authenticated` and select only (listed, active rows).
- **Grants**: `revoke all` from `anon`/`authenticated`, then minimal grants, column-level for writes. This blocks privilege escalation (e.g. `update profiles set account_type = 'vendor'`) even if a future policy is too broad.
- **Vendor capability**: only `account_type = 'vendor'` profiles can create a store, exactly one, owned by themselves, starting `pending`.
- **Role assignment**: `account_type` comes from sign-up metadata but is sanitised to `customer`/`vendor` only. The enum contains no privileged values, so metadata cannot grant admin. Vendor self-selection is a product decision: it grants only the ability to create one _pending_ store that a moderator must activate.

## Row Level Security summary

See the policy table in [DATABASE.md](DATABASE.md). pgTAP (`pnpm test:db`, DATABASE.md → Tests) covers every policy with allowed and denied cases: profiles and stores, the catalog and delivery reads, the wishlist, cart, addresses, checkouts and orders, plus the executable-function list and the immutability of order history.

## Secret management

- The app contains only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Both are public by design.
- `src/config/env.ts` refuses to start if given an `sb_secret_…` key or a legacy JWT with `role: service_role`.
- `.env*` (except `.env.example`) is git-ignored.
- Secret/service-role keys belong only in trusted server environments (Edge Functions, the admin web app's backend, CI secrets).
- If a secret key is ever bundled or committed: rotate it immediately in the Supabase dashboard; removing it from git history is not enough.

## Session storage

Sessions are stored with `expo-secure-store` (iOS Keychain, `WHEN_UNLOCKED`; Android Keystore-encrypted storage), split into ≤ 600-char chunks to stay under the iOS ~2 KB value limit. Corrupt or partial values are treated as "signed out". On web (not a production target) storage falls back to `localStorage`.

## Data handling and logging

- UI shows only mapped `userMessage`s, never raw Supabase/Postgres error text or stack traces.
- `logger` prints only in development (an `AppError` as its kind, code and HTTP status, plus the request's fixed key name from `queryKeyLabel`, which drops every value such as user ids and search text). An optional reporter receives the error object itself, whose `cause` can hold server details such as a failing row, so the reporter must scrub it before sending; none is connected yet. Never log passwords, tokens, sessions or personal data.
- Query cache is cleared on sign-out so one account's data cannot appear for the next.
- Profiles store only name, account type and avatar URL. Email remains solely in `auth.users`.

## Public catalog

- **Anonymous reads are intended** for the catalog (guest browsing, ADR-031) and nothing else. `anon` has select on catalog tables and on six presentation columns of `stores`; it has no access to profiles or any future buyer data.
- **What the public can see is one server-side decision**, `products.is_listed`, maintained by `security definer` triggers. Draft, archived, deleted and unpriced products (no active variant: the price is derived from the variants on every write, never taken from a direct write), and anything in a pending or suspended store, under an inactive category or ancestor, or of an inactive brand never leave the database. Categories are visible only while their whole chain is active, and an image tied to a variant only while that variant is active (`catalog_read.test.sql`). A product written while its store, category or brand is being suspended or deactivated cannot slip through listed: new and moved products share-lock those rows (`nowait`, `40001` on conflict), so either the status change re-derives the product or the product sees the change (DATABASE.md → Write races).
- **Product columns are granted by name.** Every current column of a listed product is public, but a column added later is readable by no client role until it is granted, and the catalog functions' whole-row reads then fail rather than leak it (`catalog_read.test.sql`).
- **Stock counts are private.** `product_variants.stock_on_hand` is not granted to any client role (`42501`); clients see `availability`, `low_stock_count` (1–5 only) and `purchasable_max` (what one order may take: the count only below `max_per_order`, at most 10), so competitors cannot read inventory beyond what any quantity cap reveals.
- **No client writes.** No client role has insert, update or delete on any catalog table; prices, stock, aggregates and listing state are written only by trusted code.
- **Catalog functions run with the caller's rights** (`security invoker`), so RLS still applies inside them. `list_products` bounds every input before comparing or casting it (`22023`): limit clamped to 1–50, ≤ 20 brand slugs of ≤ 60 characters, ≤ 10 spec keys of ≤ 40 characters with 1–20 scalar values of ≤ 200 characters each, and a sort allow-list whose refusal does not echo the input. Everything is parameterised: no client value reaches dynamic SQL. Cursors are opaque, validated, and bound to their sort (`EL100` otherwise).
- **`private` schema usage.** `anon` and `authenticated` have `usage` on `private` so invoker functions can call the helpers listed in DATABASE.md → Catalog functions; `authenticated` can also execute `place_order` (ADR-038). `execute` on every other `private` function stays revoked, and `function_privileges.test.sql` pins the full list per role. Because client roles have `usage` here, a new `private` function is executable by them through `public` until it is revoked; the test fails in that case. `private` is not exposed through the Data API.
- **Search.** Client text never reaches query syntax: it is split by the documents' parser into at most 8 tokens of ASCII letters and digits (with inner dots, such as `6.1`), and each token becomes a quoted lexeme cast to `tsquery`, never parsed as query text; `search_tsquery` drops any other token whoever calls it. There is no dynamic SQL (`search.test.sql` sends `&|!:*()`, quotes and backslashes). Every search function refuses a query over 200 characters (`22023`, in `search_query_tokens`), and only the first 100 characters ever become tokens. The typo lexicon contains only words of listed products, so a correction can never reveal a hidden product's name, and it is not readable by any client role (a direct REST request returns `PGRST205`). Relevance results stop at 400 rows and rank at most 1,000 matches, suggestions rank at most 200 and need two characters, and facets without a category or query leave out spec values, which bounds the cost of short or empty queries. Recent searches stay on the device; search text is never stored on the server.
- **Store owner ids.** No client role can select `stores.owner_id` (`42501`), not even the owner: active stores are readable by everyone, and the column is a user id. `authenticated` gets the presentation columns plus `status` and timestamps (other users only ever see active rows). Owners still reach their own row, because policies filter on `owner_id` without the caller selecting it.
- **Product detail.** `get_product`, `product_cards` and `delivery_estimate` are `security invoker`, so the same policies and column grants apply inside them (`catalog_functions.test.sql`, as `anon`). `get_product` returns `null` for an unlisted product, a pending store's product, an unknown slug and a malformed one alike, so its answer never confirms that a hidden product exists; variant payloads carry `availability` and `low_stock_count` only, never `stock_on_hand`. `product_cards` drops unlisted ids, so a device-held list cannot surface a withdrawn product, and rejects more than 50 ids. These add no `private` function executable by client roles.
- **Delivery data.** `delivery_zones` and `cities` are public reference data: read-only for every client role, active rows only, explicit column grants. `stores.city_id` is readable by `anon` (it is what "Ships from" shows) and writable by no client role, so a vendor cannot misstate where they ship from; onboarding will set it through trusted code. Delivery dates and fees are computed on the server so the product page and checkout agree; the client only displays them.
- **Device-held lists.** The buyer's delivery city, recently viewed products (id, slug and category; never prices) and recent searches are stored on the device (`expo-sqlite` key-value store, its own database file) and never sent anywhere except as query inputs. Recent searches and recently viewed are cleared when a signed-in session ends (sign-out or an expired session), so the next person on a shared device does not see them; the delivery city is a coarse location preference and is kept (owner decision, 2026-12-03). A device cart from an earlier version (guests can no longer add, ADR-046) holds only variant ids and quantities and moves into the account at sign-in. Stored values are untrusted on read: each is validated by a Zod schema and discarded if it does not match. Nothing secret is stored there; sessions stay in SecureStore.
- **Scraping.** The catalog is public by design; page sizes are capped and exact counts are not exposed. Gateway rate limiting is a hosted setting.

## Wishlist

- The first buyer-owned table. `anon` has no access at all; `authenticated` reads and deletes only its own rows (`(select auth.uid()) = user_id`) and can insert only `product_id`. Owner, price and timestamp come from the default and a definer trigger, so a client cannot save for someone else or claim a price (both refused with `42501`; `wishlist.test.sql`).
- Only customers can save (vendors keep the vendor area), and only listed products (the before-insert trigger, which runs before the policy check, refuses an unlisted product with `EL008`; the insert policy is the backstop).
- At most 200 items per buyer, enforced under a per-buyer advisory lock (verified with two concurrent sessions). There is no update grant.
- Hearts are optimistic in the app; the server is the authority and the app rolls back on refusal. Query keys carry the user id and the cache is cleared on sign-out, so one account's wishlist never shows for another.
- A guest's "save after sign-in" intent is typed data (`{ type: 'saveToWishlist', productId }`) in memory with a 15-minute expiry, discarded for vendor, recovery and account-issue outcomes.

## Cart

- Prices, totals, limits and the delivery fee are computed only by `private.price_cart`; the app displays them. `quote_cart` reads only variant ids and quantities from a guest's device, so a tampered device cart can change nothing but its own request.
- `cart_items` follows the wishlist model: own rows only, customers only, inserts of `variant_id` and `quantity`, updates of `quantity`; owner, added price and timestamps are server-set (a direct write of `added_price_minor` is refused with `42501`, verified over REST). Quantities are capped at `max_per_order`; 50 lines per buyer under an advisory lock, which removals take too, so no cart change interleaves with a placement (`cart.test.sql`).
- Stock stays private: carts see availability bands and the purchasable cap (`purchasable_max`), never `stock_on_hand`. The cart and `place_order` use the same cap, so a line the quote accepts is never refused for stock that was already short. `place_order` checks stock again under row locks.
- The guest cart on the device holds ids and quantities only (validated on read); it is merged into the account at sign-in and those lines are then removed from the device.

## Addresses

- Addresses are personal data (name, phone, street). Only their owner can read, change or delete them; `anon` has no access, another buyer sees and changes nothing (`addresses.test.sql`). No code logs phone numbers. A constraint error can carry the failing row in its `cause`, which is why a reporter must scrub `cause` (see Data handling and logging).
- `user_id`, `country_code` and timestamps are not client-writable (`42501`). Only customers can add addresses, only in served cities, and at most 10 (`EL010`) under a per-buyer lock.
- Checkouts keep a snapshot of the address, so later edits or deletes never change where a placed order goes or what its buyer sees.

## Checkout and order integrity

- **One way in.** No client role can write `checkouts`, `orders`, `order_items` or `order_status_events`. Orders are created only by `place_order` (invoker wrapper → `private.place_order`, definer, `search_path = ''`, ADR-029). History rows are immutable even for trusted code (triggers): checkouts, items and events never change, orders are never deleted and only their status can change, and none of the four tables can be truncated, not even by the owner or the service role (`checkout.test.sql`). The single exception is account deletion detaching a buyer's own rows (see Account deletion).
- **Server prices only.** The app sends the idempotency key, the address id and the total the buyer saw. The server recomputes every line price, the delivery fee and the total with the same `price_cart` the quote used, and refuses with `EL001` when the total differs. The client total is a confirmation, never an input.
- **Stock.** The cart's variants, then their products, are locked `for no key update` in id order. Stock updates refresh the product row, so without the product locks two buyers whose carts cross products could deadlock. `no key update` still queues placements that share a variant without blocking other buyers' cart inserts. Stock is checked against `stock_on_hand` under those locks, and the decrement is guarded (`where stock_on_hand >= quantity`) as a backstop. Of two concurrent buyers of the last unit, exactly one succeeds. `stock_on_hand` still never leaves the database.
- **Idempotency.** One random UUID per checkout visit (native UUID generator, never `Math.random`), reused for every retry. Repeating the same request (same key, address and total) returns the checkout it placed, with its orders' current status, so a lost response or a double tap never places a second order. The same key with another address or total is refused with `EL012` instead of silently returning an order the buyer did not ask for. Keys are unique per buyer, so one buyer's key reveals nothing to another.
- **Cash-on-delivery limits** (3 open checkouts per buyer, Rs 500,000 per checkout) are enforced in the database (`EL004`); the app only explains them.
- **Snapshots.** Items keep title, options, image key (the ordered variant's image when it has one), warranty and unit price; orders keep the store name; checkouts keep the address. Order history never changes when a listing, store or address does.
- Buyers read only their own checkouts, orders, items and events (RLS); `get_checkout` returns `null` for another buyer's id, indistinguishable from an unknown one.

## Order history

- Read-only (ADR-041). Buyers read their orders only through `list_orders`, `get_order` and `order_counts`, all `security invoker`: the owner-read policies apply and each function also filters on `auth.uid()`. Nothing in the app can change an order.
- `anon` cannot execute them; another buyer and a vendor (including the seller of the order) get an empty list, zero counts and `null` from `get_order`, indistinguishable from an unknown id (`order_history.test.sql`). Vendor access to their orders comes with the vendor order work, through its own reviewed functions.
- They return snapshots only (titles, image keys, prices, store name, the delivery address as placed), so the history never reveals later changes to listings or other people's data. The address snapshot is personal data and goes only to its buyer.
- The app validates every payload with Zod, keys every query by user id, and treats a route id that is not a UUID as not found without calling the server.

## Notification preferences

- Only the customer can read or change their own choices (`notification_preferences`, ADR-044); `anon` has no access, another buyer sees and changes nothing, and vendors cannot create a row (`notification_preferences.test.sql`).
- Clients write the three choices only: the owner comes from `auth.uid()` as the column default and the timestamp from a trigger, so a customer cannot write someone else's row (`42501`). There is no delete; the row is removed with the account.
- Marketing (`offers`) is off until the customer turns it on. Nothing sends notifications yet: the screen says so, and the sender built later must read these choices with trusted rights and honour them.

## Account deletion

- **In the app, for customers** (Security → _Delete account_; ADR-043), as Apple and Google require. The buyer types a confirmation word; the server decides everything else. `public.delete_account()` (invoker) → `private.delete_account()` (definer, `search_path = ''`) acts only on `auth.uid()` and takes no parameter, so no one can delete another account. `anon` cannot execute it; vendors and store owners are refused (`42501`); a buyer with an order still in progress is refused (`EL013`) until it is delivered or cancelled, so a courier never arrives for an order nobody can be reached about.
- **Deleted**: the `auth.users` row (sign-in, email, sessions and refresh tokens, so every device is signed out at its next refresh), the profile, addresses, cart, wishlist and notification preferences. The app then signs this device out through the normal sign-out path, which clears the query cache, recent searches, recently viewed products and leftover guest-cart lines.
- **Kept, by design**: orders, items and status events, for tax and dispute records. Their link to the account is removed (`user_id` null, readable by no client) and the checkout's address snapshot keeps only the city, province and country; the recipient's name, phone, street, area, landmark, postal code and address label are removed. Item snapshots hold product data only. What is kept is stated on the deletion screen.
- **Integrity.** The deletion and the redaction run in one transaction, under the buyer's cart lock, with their orders row-locked. The immutability triggers accept the detaching update only from inside the deletion function (a transaction-local setting naming the account, which clients cannot set and could not use without update grants they do not have) and only when nothing else changes (DATABASE.md → Account deletion; `account_deletion.test.sql`). The foreign keys stay `restrict`, so deleting a buyer with orders any other way (dashboard, Auth admin API) fails instead of dropping or orphaning history.
- An access token issued before the deletion stays valid until it expires (up to 1 hour), but it matches no row any more: reads return nothing and `delete_account` refuses it.

## Storage security

- `product-images` is public by URL with no `storage.objects` policies, so objects cannot be listed (an anonymous list request returns `[]`, verified locally) and nobody can upload. Limits: 5 MB, webp/jpeg/png.
- Vendor uploads (later) will go through a trusted function that checks store ownership, re-encodes to the fixed widths and never trusts the client's file type.
- Planned: private `avatars` and public `store-logos` with per-owner path prefixes enforced by `storage.objects` RLS.

## Known limitations

1. **Hosted auth configuration is manual.** `config.toml` only configures local Supabase. Confirmation, password policy and code-based email templates must be set in the dashboard (README → Supabase setup). If they differ, server enforcement differs.
2. **Email delivery.** Custom SMTP is configured on the hosted project (owner-reported, 2026-12-02). Confirm SPF, DKIM and DMARC for the sending domain, and raise **Authentication → Rate Limits → emails per hour** to fit expected sign-up volume.
3. **No CAPTCHA / bot protection** on sign-up, sign-in or reset. Sign-up deliberately reveals verified accounts (ADR-028), so this matters most there (Supabase supports hCaptcha/Turnstile; not yet configured). Only Supabase's default rate limits apply, and `/verify` is limited per IP, so code guessing spread over many IPs is bounded only by the 15-minute expiry.
4. **No MFA.**
5. **Vendor role is self-selected.** Mitigated by pending store status; vendor verification/KYC is not implemented.
6. **Device-local sign-out**: _Sign out_ ends this device only. Security → _Sign out other devices_ (and any password change) revokes the other sessions' refresh tokens; their current access tokens stay valid until they expire (up to 1 hour, `jwt_expiry`).
7. **No certificate pinning**; relies on platform TLS.
8. **No jailbreak/root detection**; SecureStore is weaker on compromised devices.
9. **Current-password check skips code sessions.** Supabase Auth counts every session issued by an emailed code (`amr` `otp`: sign-up verification and password recovery) as a recovery session, so on those sessions it changes the password without checking the current one (verified in the Auth source: `AuthenticationMethod.IsRecovery` returns true for `OTP`). The app always asks for and sends the current password, but the server enforces it only on password sign-ins. A stolen code-session can therefore change the password; a later password sign-in closes the gap for that device.
10. **Unverified on hosted infrastructure**: the pgTAP suite and real auth flows have not yet been run against a live Supabase stack (see the handover notes). The CI workflow (pgTAP + generated-types check) is written but has not run yet.
11. **Vendors cannot delete their account in the app.** `delete_account` refuses vendors and store owners (`stores.owner_id … on delete restrict`); vendor offboarding (store, products, sales) needs its own flow and is handled by support until then.
12. **`avatar_url`/`logo_url` accept any `https://` URL**; restrict to the project's storage domain when uploads are built.
13. **Account deletion keeps anonymised orders, and waits for open ones.** Customers with orders in progress must wait until they are delivered or cancelled (`EL013`). Deleting a buyer outside `delete_account` (dashboard, Auth admin API) fails while they have orders; the admin tooling must reuse the same detach-and-redact path. The Google Play web deletion link and the deletion-request web page are not built (owner, manual).
14. **Cash-on-delivery abuse** is bounded only by the per-account limits; there is no phone verification or per-device limit yet.
15. **Not supported yet: email change and avatar upload.** The profile edits the name only; `avatar_url` is client-writable by the existing grant but no UI writes it (see item 12).

## Engineering controls

- Architecture boundaries are lint-enforced: only feature services can reach Supabase or external APIs (`eslint.config.js`).
- External API responses are `unknown` until validated by a schema.
- CI runs typecheck, lint, unit tests, pgTAP security tests and the generated-types drift check on every pull request.
- Dependency install scripts are deny-by-default (`pnpm-workspace.yaml`).

## Future improvements

- CAPTCHA on auth endpoints; custom SMTP with SPF/DKIM/DMARC.
- MFA (TOTP) for vendors.
- Vendor verification workflow and admin moderation via a service-role backend with audit logs.
- Storage buckets with RLS and server-side image validation.
- Monitoring (Sentry via `setErrorReporter`) with PII scrubbing.
- Supabase Advisors (security/performance lints) in CI.
- Vendor account deletion and offboarding.
