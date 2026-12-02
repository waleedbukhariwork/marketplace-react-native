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

- `features/auth`: everything identity related: screens (welcome, sign-in, sign-up, verify-email, forgot/reset password, account-issue), `AuthProvider`, `useOwnProfile`, `useAppRoute`, route resolution, Zod schemas, auth/profile services.
- `features/customer`, `features/vendor`: placeholder home screens. Each will grow its own `services/`, `hooks/` and `components/` as catalog, store management and orders arrive.

Folders are created when they have content; there are no empty placeholder directories.

## Navigation

Routes (Expo Router, `src/app/`):

| Path                                                                                       | File                          | Area                            |
| ------------------------------------------------------------------------------------------ | ----------------------------- | ------------------------------- |
| `/`                                                                                        | `index.tsx`                   | redirect hub (always reachable) |
| `/welcome`, `/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password`, `/reset-password` | `(auth)/*`                    | `auth`                          |
| `/new-password`                                                                            | `(recovery)/new-password.tsx` | `recovery`                      |
| `/customer`                                                                                | `customer/index.tsx`          | `customer`                      |
| `/vendor`                                                                                  | `vendor/index.tsx`            | `vendor`                        |
| `/account-issue`                                                                           | `account-issue.tsx`           | `account_issue`                 |

`customer/` and `vendor/` are real URL segments (not groups) so each role's screens have unambiguous paths; two groups that each had an `index.tsx` would both claim `/`.

### Route protection

1. `useAppRoute()` combines auth status, the password-recovery phase and the profile query into one `AppRoute` (`loading | auth | recovery | customer | vendor | account_issue`) via the pure function `resolveAppRoute`.
2. The root `Stack` wraps each area in `<Stack.Protected guard={route === '<area>'}>`. Exactly one area is enabled at a time.
3. When a guard turns false while the user is inside it, Expo Router removes those screens and redirects to the anchor (`index`). `index` renders `<Redirect href={APP_ROUTE_HREF[route]}>`. Because the guards and the redirect read the same value, the destination is always enabled: no loops.
4. While `route === 'loading'`, the native splash stays visible (capped at 6 s, after which `index` shows a spinner). This prevents flicker between screens during startup.

These guards are **UX only**. A user who bypassed them would still be limited by RLS.

## Authentication lifecycle

```text
App start
  └─ supabase client created (module load); session read from SecureStore
  └─ AuthProvider subscribes to onAuthStateChange      status = initializing
       └─ INITIAL_SESSION(session | null)              status = signed_in | signed_out
            └─ signed_in → useOwnProfile query          route = loading
                 ├─ profile.customer → /customer
                 ├─ profile.vendor   → /vendor
                 ├─ null / error     → /account-issue (retry, sign out)
            └─ signed_out → /welcome
```

- **Sign-up**: `signUp` with `{ full_name, account_type }` metadata → DB trigger creates the profile. With email confirmation on, no session is returned → `/verify-email`, where the 6-digit code is exchanged via `verifyOtp({ type: 'email' })` → `SIGNED_IN`.
- **Duplicate sign-up** (owner decision, ADR-028): a **verified** email gets `user_already_exists` → "An account with this email already exists" with _Sign in_ and _Reset password_, which open those screens with the email prefilled (validated by `useEmailParam`). A registered but **unverified** email gets a normal response and a fresh code, so it continues to `/verify-email` (both verified locally on GoTrue v2.199.0).
- **Sign-in**: `signInWithPassword` → `SIGNED_IN` → guards navigate. `email_not_confirmed` offers a jump to code entry.
- **Password reset** (three steps, see below): `/forgot-password` → `/reset-password` (code) → `/new-password`.
- **Code entry**: both code screens are `CodeEntryForm`: one `OtpInput` (a single hidden `TextInput` drawn as 6 cells, AutoFill hint `one-time-code` on iOS and `email-otp` on Android), auto-submit on the last digit through `useSingleFlight`, and a button fallback. A rejected code clears the cells and keeps focus; network and rate-limit failures keep the digits for a retry.
- **Resend**: `ResendCode` + `useCodeResend`. A cooldown (`appConfig.auth.resendCooldownMs`, 60 s, the same as Supabase's per-user email interval) starts after sign-up, the reset request and every resend. It is stored as a wall-clock window per `purpose:email` in an in-memory store (`codeCooldowns`), so it survives backgrounding, remounts and navigating away. A server rate limit restarts it with a 5-minute backoff.
- **Session refresh**: `autoRefreshToken` + an `AppState` listener that starts/stops refresh on foreground/background.
- **Expiry/revocation**: a failed refresh emits `SIGNED_OUT` → back to `/welcome`; the query cache is cleared.
- **Sign-out**: `signOut({ scope: 'local' })` (this device only) → `SIGNED_OUT`.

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
- **Step 3 outcomes.** Success clears the marker, signs out other sessions (best effort), and the guards take the user home. Validation, network and rate-limit errors stay on step 3. Authentication errors (expired or rejected session, reauthentication needed) discard the recovery session. _Cancel reset_ signs out. The recovery stack has no back button or swipe-back.

## State management

| Kind        | Tool                  | Where                           |
| ----------- | --------------------- | ------------------------------- |
| Session     | React context         | `AuthProvider`                  |
| Server data | TanStack Query        | feature hooks (`useOwnProfile`) |
| Forms       | react-hook-form + Zod | screens                         |
| Local UI    | `useState`            | components                      |

Query defaults (`lib/query/queryClient.ts`): retries only for network/timeout/rate-limit errors (max 2), mutations never retry, 30 s stale time. App foregrounding is wired to TanStack's `focusManager`.

## API communication

- **Supabase**: only through `lib/supabase/client.ts`, only from services, and every response goes through `throwIfError` / `unwrap` (`lib/supabase/result.ts`) so failures always surface as `AppError`. The client's `fetch` uses `fetchWithTimeout` (`appConfig.network.supabaseTimeoutMs`) so a hung connection fails instead of spinning.
- **Other REST APIs**: `createHttpClient({ baseUrl, defaultHeaders, getAccessToken, timeoutMs })`: JSON in/out, query params, bearer auth, caller `AbortSignal` + timeout, HTTP status → `AppError` kind. A response is typed only when a `schema` validates it at runtime; without one the result is `unknown`, so unchecked casts are impossible. Unused by product code today; the first external integration starts from this tested base.
- **Hooks**: reads are `useQuery` with keys from `lib/query/queryKeys.ts`; writes are `useMutation`. Retry policy and stale times come from `appConfig`.

## Error handling

One pipeline for every failure:

1. Services convert Supabase errors with `throwIfError`/`unwrap`; `httpClient` throws `AppError` directly.
2. `toAppError(unknown)` maps Supabase Auth codes, Postgrest codes (`42501` → authorization), fetch `TypeError`s (→ network) and anything else (→ unexpected) to `AppError { kind, userMessage, code, status, cause }`.
3. All user-facing error copy lives in the copy catalog (`copy.errors` in `src/i18n/en.ts`).
4. UI renders `getErrorMessage(error)` via `InlineMessage` (forms), `ErrorState` (screens) or `QueryStateView` (query-backed views). Raw backend text is never shown.
5. Logging is centralized: TanStack's `QueryCache`/`MutationCache` `onError` reports only `unexpected`/`database` errors through `logger`; `RootErrorBoundary` catches render crashes. `setErrorReporter` is the single hook for Sentry.

## Forms

Every form is created with `useZodForm(schema, { defaultValues })` (`lib/forms`): Zod resolver, `onTouched` validation, and `submit(onValid)`, which validates and passes only parsed values. Fields bind through `components/form` (`FormTextField`, `FormEmailField`, `FormPasswordField purpose='current' | 'new'`, `FormOtpField`), which own keyboard types, autofill and autocomplete hints. Schemas live in `features/<f>/schemas` and are the client mirror of server rules.

## Loading and empty states

- Full screen: `LoadingView`. Startup: native splash until the route is resolved.
- Query-backed views: `QueryStateView` (loading → error with retry → content).
- Actions: `Button loading` (disables and shows a spinner).
- Error screens: `ErrorState`; empty/placeholder screens: `EmptyState`.

## Copy, localisation and RTL

All user-visible text (screens, validation messages, errors, accessibility labels) lives in one typed catalog, `src/i18n/en.ts`, exposed as `copy`; placeholders are filled with `formatMessage(template, values)`. Adding a language means adding another `Messages` catalog (the type forces every key to exist) and selecting it in `src/i18n/index.ts` from the device locale, which needs `expo-localization`, not yet installed. Layout uses logical `start`/`end` properties so right-to-left languages such as Urdu mirror correctly; `AppText` offers no physical left/right alignment.

## Connectivity

`connectQueryLifecycle` (`lib/query/appLifecycle.ts`) connects TanStack Query to the device: `AppState` drives refetch-on-foreground, and NetInfo drives `onlineManager`. Offline, queries pause and resume automatically on reconnect; mutations use `networkMode: 'always'` so writes fail immediately with the network error instead of silently replaying later. `OfflineBanner` (root layout) tells the user they are offline. Unknown connectivity counts as online so requests are never blocked by a missing signal.

## Design system

`src/theme/tokens.ts` defines light/dark colors (WCAG AA text contrast), a 4-pt spacing scale, radii, a system-font type scale, layout constants (48-pt touch targets, 52-pt controls, 480-pt max content width) and `boxShadow` shadows. `useTheme()` selects colors from the OS color scheme; `useThemedStyles(factory)` memoises themed StyleSheets. Primitives: `AppText`, `Button`, `TextField`, `PasswordField`, `Screen` (safe area + keyboard avoidance + max width), `LoadingView`, `ErrorMessage`, `EmptyState`. Icons are SF Symbols / Material Symbols via `expo-symbols`.

## Startup and providers

`_layout.tsx`: `SplashScreen.preventAutoHideAsync()` at module load → `AppProviders` (QueryClientProvider → AuthProvider) → `RootNavigator` (theme, status bar, guarded Stack). No custom fonts are loaded (system fonts), so there is no font-loading gate.

## Security boundaries

See [SECURITY.md](SECURITY.md). In short: the device holds only the publishable key and the user's own session; everything else is enforced by RLS, column grants and the `security definer` sign-up trigger.
