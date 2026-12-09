# Moving from the earlier Assistant

The earlier self-hosted Assistant kept training in its `training` extension and health data in its `health` extension, one profile per person. Two steps move them into OpenTrenerino, one account per profile. Both only read the earlier install, and the import only adds: running it again does no harm.

1. Create the accounts in OpenTrenerino first: the first person signs up, the others are invited.

2. In the earlier Assistant's folder, export its data (a text file with one row a line):

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/open-trenerino/open-trenerino/main/apps/web/scripts/export-assistant.sql
   docker compose exec -T db psql -U assistant -d assistant -qtA < export-assistant.sql > assistant-export.ndjson
   ```

3. In OpenTrenerino's folder, import it, naming the account of each earlier profile (one profile and one account need no name):

   ```bash
   docker compose exec -T app node scripts/import-assistant.mjs --map alex=alex@example.org < assistant-export.ndjson
   ```

   `--dry-run` only counts the rows. A profile without an account is listed and left out.

Plans, workouts, templates, own exercises with their photos, the weekly goal, the synced Garmin, Strava and Withings data, the journal and the Garmin profile come along. The sign-ins do not: they are encrypted with the earlier install's key. Sign in again on Settings, Connections; the sync then fetches only what is newer.
