# cc-outreach-be

## Copying `all_contacts` from Supabase (one-off)

The table lives in its own `legacy` schema, which Prisma Migrate does not manage, so migrations and `migrate reset` leave it alone. Do not move it to `public`.

You need `psql`, `pg_dump` and `pg_restore` 18 or newer.

`SOURCE_URL` is the Supabase **session pooler** or direct connection string (port 5432, not the 6543 transaction pooler), from **Connect** in the Supabase dashboard. `TARGET_URL` is your `DATABASE_URL` without the `?schema=public` suffix, which `psql` rejects.

```sh
pg_dump "$SOURCE_URL" -Fc --no-owner --no-privileges --no-policies -t public.all_contacts -f all_contacts.dump
pg_restore -d "$TARGET_URL" --no-owner --no-privileges --single-transaction all_contacts.dump
psql "$TARGET_URL" -v ON_ERROR_STOP=1 --single-transaction \
  -c 'CREATE SCHEMA IF NOT EXISTS legacy' \
  -c 'ALTER TABLE public.all_contacts SET SCHEMA legacy' \
  -c 'ALTER TABLE legacy.all_contacts ADD COLUMN IF NOT EXISTS saved_at timestamptz'
psql "$TARGET_URL" -c 'SELECT count(*) FROM legacy.all_contacts'
rm all_contacts.dump
```

Compare the count with the one in Supabase. The dump holds personal data, so delete it when done.

A single-table dump does not include custom types, extensions or referenced tables. If `pg_restore` reports one missing, create it in the target first; the failed restore leaves nothing behind.

Read it with `listUnsavedContacts` in `src/lib/allContacts.ts`.

## Tests

`npm test` needs no database; tests that do are skipped. To run them too, create `.env.test` (git-ignored) once, pointing to a migrated database that is safe to write to (not production):

```sh
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/dbname
```
