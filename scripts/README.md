# Operational Scripts

## Supabase Backup

Set `SUPABASE_DB_URL` to the Supabase Transaction pooler connection string on port `6543`, then run:

```bash
bash scripts/backup-supabase.sh
```

The dump is written to `backups/supabase-<timestamp>.sql.gz`.

Restore only into a scratch Supabase project:

```bash
gunzip -c backups/supabase-YYYYMMDDTHHMMSSZ.sql.gz | psql "$SCRATCH_SUPABASE_DB_URL"
```

Verify with row counts after restore, for example:

```bash
psql "$SCRATCH_SUPABASE_DB_URL" -c "select count(*) from public.templates;"
```

## Load Test

Install k6 separately, then target a Vercel preview URL, not production:

```bash
BASE_URL="https://your-preview.vercel.app" AUTH_COOKIE="sb-access-token=..." FLYER_ID="..." BASKET_ID="..." k6 run scripts/loadtest.k6.js
```

Run it before each scale milestone and compare p95 latency, error rate, and Vercel/Supabase dashboards during the run.
