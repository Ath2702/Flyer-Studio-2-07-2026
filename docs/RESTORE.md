# Restore Drill
1. Create a scratch Supabase project; never restore over production.
2. Set `SCRATCH_SUPABASE_DB_URL` to its Transaction pooler URL on port `6543`.
3. Run `gunzip -c backups/supabase-YYYYMMDDTHHMMSSZ.sql.gz | psql "$SCRATCH_SUPABASE_DB_URL"`.
4. Verify schema load with `psql "$SCRATCH_SUPABASE_DB_URL" -c "\dt public.*"`.
5. Verify key data with `select count(*) from public.templates;`.
6. Verify user data with `select count(*) from public.stores;`.
7. Open Supabase Table Editor and spot-check restored rows.
8. Run the app against the scratch project only if smoke testing is needed.
9. Record the dump filename, restore date, and row counts in launch notes.
10. Run this drill once before inviting the first trial cohort.
