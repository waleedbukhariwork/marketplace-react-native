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
- `secure_password_change` is on. It requires a reauthentication nonce only for sessions older than 24 hours, so a fresh recovery session can set a password; `reauthentication_needed` discards the recovery session.
- **Rate limits (server-enforced; the app mirrors them for UX only).** Supabase defaults ([docs](https://supabase.com/docs/guides/auth/rate-limits)): one email per address per 60 s (`auth.email.max_frequency`); 2 emails per hour project-wide with the built-in sender (custom SMTP required; `auth.rate_limit.email_sent`); `/signup`, `/recover`, `/resend`: 30 requests per 5 min per IP; `/verify`: 30 per 5 min per IP (`auth.rate_limit.token_verifications`). Hosted values: **Authentication → Rate Limits**. The client cooldown is 60 s, then 5 min after any 429 (`over_email_send_rate_limit`, `over_request_rate_limit`).
- **Brute force.** 10⁶ codes; at 30 verifications per 5 minutes per IP, one IP gets about 90 guesses per 15-minute code (≈0.009%). Verified locally: five wrong codes do not lock the code (the correct one still works), so the per-IP limit and the expiry are the only bounds and distributed guessing is a residual risk (see Known limitations). Codes are single-use.
- Resend and reset requests look the same whether or not the email exists: same copy, same cooldown.
- **Sign-up discloses verified accounts (owner decision, ADR-028).** Signing up with a verified email says the account exists, so registered emails can be discovered, bounded only by Supabase's sign-up limit (30 per 5 minutes per IP). Reset requests and resends still answer `200` for known and unknown emails alike (verified locally). Mitigation planned: CAPTCHA on sign-up.
- Sessions: access JWT (1 h) + rotating refresh token (`enable_refresh_token_rotation`). Refresh runs only while the app is foregrounded. A failed refresh signs the user out.
- Sign-out is device-local (`scope: 'local'`).

## Authorization

- **Frontend route guards are UX, not security.**
- **RLS** on every `public` table; policies are explicit, per operation, `to authenticated`, keyed to `(select auth.uid())`.
- **Grants**: `revoke all` from `anon`/`authenticated`, then minimal grants, column-level for writes. This blocks privilege escalation (e.g. `update profiles set account_type = 'vendor'`) even if a future policy is too broad.
- **Vendor capability**: only `account_type = 'vendor'` profiles can create a store, exactly one, owned by themselves, starting `pending`.
- **Role assignment**: `account_type` comes from sign-up metadata but is sanitised to `customer`/`vendor` only. The enum contains no privileged values, so metadata cannot grant admin. Vendor self-selection is a product decision: it grants only the ability to create one _pending_ store that a moderator must activate.

## Row Level Security summary

See the policy table in [DATABASE.md](DATABASE.md). Tested by pgTAP (`pnpm test:db`).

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
- `logger` prints only in development and forwards error kind/code to an optional reporter. Never log passwords, tokens, sessions or personal data.
- Query cache is cleared on sign-out so one account's data cannot appear for the next.
- Profiles store only name, account type and avatar URL. Email remains solely in `auth.users`.

## Storage security

No buckets exist yet. The planned design (DATABASE.md → Storage strategy) uses per-owner path prefixes enforced by `storage.objects` RLS, MIME and size limits on buckets, private avatars and listing-disabled public product media.

## Known limitations

1. **Hosted auth configuration is manual.** `config.toml` only configures local Supabase. Confirmation, password policy and code-based email templates must be set in the dashboard (README → Supabase setup). If they differ, server enforcement differs.
2. **Email delivery.** Custom SMTP is configured on the hosted project (owner-reported, 2026-12-02). Confirm SPF, DKIM and DMARC for the sending domain, and raise **Authentication → Rate Limits → emails per hour** to fit expected sign-up volume.
3. **No CAPTCHA / bot protection** on sign-up, sign-in or reset. Sign-up deliberately reveals verified accounts (ADR-028), so this matters most there (Supabase supports hCaptcha/Turnstile; not yet configured). Only Supabase's default rate limits apply, and `/verify` is limited per IP, so code guessing spread over many IPs is bounded only by the 15-minute expiry.
4. **No MFA.**
5. **Vendor role is self-selected.** Mitigated by pending store status; vendor verification/KYC is not implemented.
6. **Device-local sign-out**: other devices stay signed in until their tokens expire. No "sign out everywhere" UI yet.
7. **No certificate pinning**; relies on platform TLS.
8. **No jailbreak/root detection**; SecureStore is weaker on compromised devices.
9. **Unverified on hosted infrastructure**: the pgTAP suite and real auth flows have not yet been run against a live Supabase stack (see the handover notes). The CI workflow (pgTAP + generated-types check) is written but has not run yet.
10. **`stores.owner_id` cascades on user deletion**; must change before orders exist.
11. **`avatar_url`/`logo_url` accept any `https://` URL**; restrict to the project's storage domain when uploads are built.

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
- Server-side order/price computation (Edge Functions or Postgres functions); never trust client totals.
- Monitoring (Sentry via `setErrorReporter`) with PII scrubbing.
- Supabase Advisors (security/performance lints) in CI; pgTAP in CI.
- Account deletion flow (store and app-store policy requirement).
