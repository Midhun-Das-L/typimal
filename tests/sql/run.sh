#!/usr/bin/env bash
# Runs the schema and its security tests against a Postgres database.
# Usage: DATABASE_URL=postgres://user:pass@localhost:5432/postgres tests/sql/run.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
url="${DATABASE_URL:?set DATABASE_URL}"
psql "$url" -v ON_ERROR_STOP=1 -q -c "drop schema if exists public cascade; create schema public; drop schema if exists auth cascade;"
psql "$url" -v ON_ERROR_STOP=1 -q -f "$here/supabase_stub.sql"
psql "$url" -v ON_ERROR_STOP=1 -q -f "$here/../../supabase/schema.sql"
psql "$url" -v ON_ERROR_STOP=1 -q -f "$here/rls.test.sql"
