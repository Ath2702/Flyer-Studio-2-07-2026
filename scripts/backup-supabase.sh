#!/usr/bin/env bash
set -euo pipefail

: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL to the Supabase Transaction pooler URL on port 6543}"

mkdir -p backups
pg_dump "$SUPABASE_DB_URL" | gzip > "backups/supabase-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
