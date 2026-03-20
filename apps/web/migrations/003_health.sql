-- 003: health data from Garmin, Strava and Withings, filled by the sync service (apps/sync).
CREATE SCHEMA health;

-- Garmin login tokens, Fernet-encrypted with TOKEN_ENCRYPTION_KEY. Only the sync service has the key.
CREATE TABLE health.secret_garmin_tokens (
  user_id        text PRIMARY KEY REFERENCES app.users(id) ON DELETE CASCADE,
  ciphertext  text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- One row per (person, metric, day). `data` is Garmin's raw payload; has_value answers
-- "does this day hold a real reading" (Garmin returns all-null objects for empty days).
CREATE TABLE health.synced_metric_days (
  user_id text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  metric     text NOT NULL,
  day        date NOT NULL,
  data       jsonb,
  has_value  boolean,
  synced_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, metric, day)
);

CREATE TABLE health.synced_activities (
  user_id           text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  activity_id       text NOT NULL,
  sport             text NOT NULL,
  name              text,
  start_time        timestamptz NOT NULL,
  start_time_local  text NOT NULL,
  distance_m        double precision,
  duration_s        double precision,
  moving_s          double precision,
  elevation_gain_m  double precision,
  avg_hr            integer,
  max_hr            integer,
  avg_power         integer,
  max_power         integer,
  norm_power        integer,
  calories          integer,
  training_load     double precision,
  has_gps           boolean NOT NULL DEFAULT false,
  garmin_workout_id text,
  raw               jsonb,
  synced_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, activity_id)
);
CREATE INDEX synced_activities_user_start_idx
  ON health.synced_activities(user_id, start_time_local DESC);
CREATE INDEX synced_activities_user_sport_idx
  ON health.synced_activities(user_id, sport);

-- GPS / HR / power / running-dynamics streams per activity. streams->>'v' is the schema version.
CREATE TABLE health.synced_activity_streams (
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  activity_id text NOT NULL,
  streams     jsonb NOT NULL,
  efforts_v   integer,
  synced_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, activity_id)
);

CREATE TABLE health.synced_weight (
  user_id text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  day        date NOT NULL,
  source     text NOT NULL,
  weight_kg  double precision NOT NULL,
  raw        jsonb,
  synced_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day, source)
);

CREATE TABLE health.synced_planned_events (
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  event_id    text NOT NULL,
  day         date NOT NULL,
  time_local  text,
  kind        text NOT NULL,
  title       text,
  sport       text,
  description text,
  duration_s  double precision,
  distance_m  double precision,
  target_load double precision,
  source      text NOT NULL DEFAULT 'garmin',
  synced_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, event_id)
);
CREATE INDEX synced_planned_events_user_day_idx
  ON health.synced_planned_events(user_id, day);

-- Subjective journal (RPE, soreness, mood). activity_id NULL = a note about the whole day.
CREATE TABLE health.journal_entries (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  day         date NOT NULL,
  activity_id text,
  rpe         integer,
  soreness    integer,
  location    text,
  mood        integer,
  note        text,
  illness     boolean NOT NULL DEFAULT false,
  injury      boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX journal_entries_user_day_activity_idx
  ON health.journal_entries(user_id, day, activity_id) NULLS NOT DISTINCT;

-- Sync bookkeeping, written by the sync service.
CREATE TABLE health.sync_state (
  user_id            text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  source             text NOT NULL,
  cursor             jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_full_sync_at  timestamptz,
  last_sync_at       timestamptz,
  PRIMARY KEY (user_id, source)
);

CREATE TABLE health.sync_runs (
  id           text PRIMARY KEY,
  user_id      text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  kind         text NOT NULL,              -- incremental | backfill
  status       text NOT NULL,              -- running | ok | partial | failed
  started_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  error        text,
  detail       jsonb,
  progress     double precision,           -- 0..1 while running
  phase        text,                       -- a short label ("Fetching history: March 2024")
  since        date,
  -- Touched with every progress step: a 'running' row that stops beating was cut off (container restart).
  heartbeat_at timestamptz
);
CREATE INDEX sync_runs_user_started_idx ON health.sync_runs(user_id, started_at DESC);

-- "Sync now" and "fetch older data" from Connections. The web app inserts a row; the sync service
-- picks it up within seconds (started_at), runs it and fills finished_at.
CREATE TABLE health.sync_requests (
  id           text PRIMARY KEY,
  user_id      text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  source       text NOT NULL DEFAULT 'garmin',
  kind         text NOT NULL,              -- incremental | backfill
  since        date,                       -- backfill: fetch data back to this day
  requested_at timestamptz NOT NULL DEFAULT now(),
  started_at   timestamptz,
  finished_at  timestamptz
);
CREATE INDEX sync_requests_pending_idx ON health.sync_requests(requested_at) WHERE started_at IS NULL;

-- Connected accounts, without the secret: the web app cannot read secret_garmin_tokens, so the service
-- mirrors who has a login here (and when it stopped working).
CREATE TABLE health.connected_accounts (
  user_id       text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  source        text NOT NULL,
  connected_at  timestamptz NOT NULL DEFAULT now(),
  status        text NOT NULL DEFAULT 'connected', -- connected | reconnect | disconnected
  checked_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, source)
);
-- More sources than Garmin (Strava, Withings) and writes back to them.
-- The web app never talks to a source itself: it queues a row in health.outbox and the `connectors`
-- loop of the sync service (`python -m sync connectors`) runs it within seconds.

-- OAuth logins of the API sources: the app's own client id/secret (typed in Connections) and the
-- tokens, Fernet-encrypted with TOKEN_ENCRYPTION_KEY like the Garmin tokens. Service role only.
CREATE TABLE health.secret_oauth (
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  provider    text NOT NULL,              -- strava | withings
  ciphertext  text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, provider)
);

-- An OAuth sign-in in progress: `python -m sync connect <provider>` adds the row with a random state,
-- the provider sends the browser back to /health/oauth, which stores the code here; the command (or the
-- connectors service) trades it for tokens. A code alone is useless without the client secret.
CREATE TABLE health.oauth_pending (
  state         text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  provider      text NOT NULL,
  redirect_uri  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  code          text,
  error         text,
  received_at   timestamptz
);

-- Strava activities, linked to the Garmin activity of the same workout when there is one (Garmin
-- uploads to Strava, so most runs are both).
CREATE TABLE health.synced_strava_activities (
  user_id             text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  strava_id           text NOT NULL,
  name                text,
  description         text,
  sport               text NOT NULL,
  start_time          timestamptz NOT NULL,
  distance_m          double precision,
  duration_s          double precision,
  garmin_activity_id  text,
  raw                 jsonb,
  synced_at           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, strava_id)
);
CREATE INDEX synced_strava_activities_user_start_idx
  ON health.synced_strava_activities(user_id, start_time DESC);
CREATE INDEX synced_strava_activities_garmin_idx
  ON health.synced_strava_activities(user_id, garmin_activity_id);

-- Writes to the sources, run in order by the connectors service. target: garmin | strava | withings.
-- op (garmin): send_workout, remove_workout, add_weight, edit_activity; (strava): edit_activity.
CREATE TABLE health.outbox (
  id            text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  target        text NOT NULL,
  op            text NOT NULL,
  payload       jsonb NOT NULL,
  state         text NOT NULL DEFAULT 'queued',   -- queued | running | done | failed | unsupported
  result        jsonb,
  error         text,
  requested_by  text,                              -- 'app', 'claude', or the part of the app that asked
  requested_at  timestamptz NOT NULL DEFAULT now(),
  started_at    timestamptz,
  finished_at   timestamptz
);
CREATE INDEX outbox_queued_idx ON health.outbox(requested_at) WHERE state = 'queued';
CREATE INDEX outbox_user_idx ON health.outbox(user_id, requested_at DESC);

-- Workouts this app put on the Garmin calendar, by the caller's own reference (e.g. a training
-- session id): sending the same ref again replaces the workout, and the calendar does not show
-- them twice (once from here, once synced back from Garmin).
CREATE TABLE health.pushed_workouts (
  user_id            text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  ref                text NOT NULL,
  garmin_workout_id  text,
  schedule_id        text,
  day                date,
  title              text,
  sport              text,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, ref)
);

-- Per-person switches of the connectors (e.g. copy new Withings weigh-ins to Garmin), set from the
-- Connections page or by Claude, read by the service.
CREATE TABLE health.connector_options (
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  key         text NOT NULL,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
-- The Garmin user profile, as Garmin answers it (raw JSON, read by src/lib/health/profile.ts).
-- The Garmin sync refreshes it on every pass; the connectors service after each profile write and when the
-- page asks (outbox op refresh_profile). Changes go through health.outbox (op update_profile, add_weight).
CREATE TABLE health.garmin_profile (
  user_id      text PRIMARY KEY REFERENCES app.users(id) ON DELETE CASCADE,
  settings     jsonb,      -- /userprofile-service/userprofile/user-settings (userData, userSleep, ...)
  hr_zones     jsonb,      -- /biometric-service/heartRateZones: one object per sport
  power_zones  jsonb,      -- /biometric-service/powerZones/sports/all: one object per sport
  errors       jsonb NOT NULL DEFAULT '{}',   -- part -> why Garmin did not answer it on the last read
  fetched_at   timestamptz NOT NULL DEFAULT now()
);
