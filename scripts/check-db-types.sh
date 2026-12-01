#!/usr/bin/env bash
# Fails when src/lib/supabase/database.types.ts doesn't match the schema built from supabase/migrations.
# Requires a running local database (`pnpm db:start` locally, `supabase db start` in CI).
set -euo pipefail

FILE="src/lib/supabase/database.types.ts"

pnpm db:types

# `git status` (not `git diff`) so an untracked or missing file also fails.
if [ -n "$(git status --porcelain -- "$FILE")" ]; then
  echo "$FILE is out of date with supabase/migrations. Run 'pnpm db:types' and commit the result." >&2
  git --no-pager diff -- "$FILE" >&2 || true
  exit 1
fi

echo "$FILE is up to date."
