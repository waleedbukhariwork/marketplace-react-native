# CLAUDE.md

@AGENTS.md

AGENTS.md (imported above) is the source of truth. Its **Hard rules** apply to every change. This file adds how Claude works here.

## Non-negotiables (summary of the hard rules)

- Security first, end to end: database, transport and app. UI checks are never the boundary.
- Centralized: use the building blocks in AGENTS.md; extend them rather than duplicating.
- Same layering everywhere: route → screen → hook → service → client → database.
- One import/export standard (AGENTS.md → Imports and exports): named exports, explicit index files, `@/` across modules, typed imports, fixed order, no cycles. Lint-enforced.
- Zero AI slop. Comments only where needed: one short line on _why_, two at most (lint-enforced). No restating, narration, banners or usage notes (AGENTS.md → Comments).
- **Never apply migrations or `git push`. Commit only when the owner explicitly asks**, as logical grouped commits with professional Conventional Commit messages and no co-author/attribution trailers.

## How to work

1. Inspect before modifying: read the files you will touch, their tests and relevant ADRs in docs/DECISIONS.md.
2. Make the smallest change that solves the problem properly, using existing building blocks.
3. Add or update tests with every behaviour change (Jest; pgTAP for database security).
4. For UI changes, walk the UI review checklist in AGENTS.md and name what needs a device check.
5. Before declaring done, run and report real results: `pnpm check` and `pnpm format:check`; for any change under `supabase/`, `pnpm ci:local` (fresh database, as CI). Without Docker, say the database job was not run.
6. Update docs in the same change when architecture, schema, security or setup changes; add an ADR for decisions.
7. Never claim external setup (Supabase dashboard, EAS, store accounts) is done. List it as a manual step.
8. Expo, Supabase and pnpm APIs change: verify against current docs or installed types before use.
