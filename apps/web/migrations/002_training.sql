-- 002: training plans, workouts, templates and the exercise library.
CREATE SCHEMA training;

-- A plan: a goal over a stretch of days ("Half marathon in 12 weeks"). Sessions may also stand alone.
CREATE TABLE training.plans (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  goal        text CHECK (length(goal) <= 1000),
  sport       text,                              -- the main discipline, or NULL for a mixed plan
  start_day   date,
  end_day     date,
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'done', 'archived')),
  notes       text CHECK (length(notes) <= 4000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (end_day IS NULL OR start_day IS NULL OR end_day >= start_day)
);
CREATE INDEX plans_user_idx ON training.plans(user_id, status);

-- One session on a day. Endurance: `steps` (the structured workout, the shape health__send_workout takes)
-- and/or duration/distance. Strength: `exercises` [{name, sets: [{reps, kg, seconds}], rest_s, note}].
-- Logging fills `result` ({exercises: [... sets with done], rpe, note, started_at, finished_at}).
CREATE TABLE training.sessions (
  id            text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  plan_id       text REFERENCES training.plans(id) ON DELETE SET NULL,
  day           date NOT NULL,
  time_local    text CHECK (time_local ~ '^\d{2}:\d{2}$'),
  sport         text NOT NULL,
  title         text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  description   text CHECK (length(description) <= 4000),
  duration_min  integer CHECK (duration_min BETWEEN 1 AND 1440),
  distance_m    double precision CHECK (distance_m > 0),
  steps         jsonb,
  exercises     jsonb,
  status        text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'done', 'skipped')),
  result        jsonb,
  done_at       timestamptz,
  -- The real activity this session became (e.g. a Garmin activity id), set when Claude matches it.
  activity_ref  text,
  -- When it was put on the watch (Claude, through health__send_workout with ref "training:<id>").
  sent_at       timestamptz,
  source        text,                            -- where it came from, if not typed in (e.g. 'claude')
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_day_idx ON training.sessions(user_id, day);
CREATE INDEX sessions_plan_idx ON training.sessions(plan_id);

-- Reusable workouts ("Full body A"): start a session from one in a tap.
CREATE TABLE training.templates (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  sport       text NOT NULL,
  description text CHECK (length(description) <= 4000),
  steps       jsonb,
  exercises   jsonb,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX templates_user_idx ON training.templates(user_id);
-- Many plans, exactly one active per person.
ALTER TABLE training.plans ADD COLUMN active boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX plans_one_active_idx ON training.plans(user_id) WHERE active;

-- The items of a workout: [{kind: 'cardio', sport, name?, duration_min?, distance_m?, steps?, note?, done?}
-- or {kind: 'exercise', ref?, name, unit: reps|seconds|minutes, sets: [{reps, kg, seconds, done}], rest_s?, note?}].
-- Older rows (from an import) may keep `steps`/`exercises`; the app reads them as items. `sport` is the main sport.
ALTER TABLE training.sessions ADD COLUMN items jsonb;
ALTER TABLE training.templates ADD COLUMN items jsonb;

-- A person's own exercises, next to the built-in ones in src/lib/training/library.ts.
CREATE TABLE training.library (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  kind        text NOT NULL CHECK (kind IN ('cardio', 'exercise')),
  sport       text,                              -- cardio: its sport
  unit        text CHECK (unit IN ('reps', 'seconds', 'minutes')),
  muscles     text[] NOT NULL DEFAULT '{}',
  description text CHECK (length(description) <= 2000),
  cautions    jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX library_user_idx ON training.library(user_id);
-- An own exercise can have photos too, from the same source as the built-in ones (Free Exercise
-- DB, public domain): `photo` names that database's exercise, whose start (0) and end (1) pictures are kept here
-- once fetched, so they show without reaching the internet again.
ALTER TABLE training.library ADD COLUMN photo text CHECK (photo IS NULL OR photo ~ '^[A-Za-z0-9_-]{1,100}$');

CREATE TABLE training.photos (
  user_id     text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  source_id   text NOT NULL,                     -- the Free Exercise DB id, e.g. Lying_Leg_Curls
  frame       smallint NOT NULL CHECK (frame IN (0, 1)),
  mime        text NOT NULL,
  bytes       bytea NOT NULL,
  fetched_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, source_id, frame)
);
