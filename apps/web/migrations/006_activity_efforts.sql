-- 006: the fastest stretches (400 m to the marathon) inside every run, worked out in the background from its
-- streams, or from Garmin's fastest splits when it has none (lib/health/efforts.server.ts). Small rows, so the
-- year's pages read them without touching the streams. v is the version of the computation.
CREATE TABLE health.activity_efforts (
  user_id     text NOT NULL,
  activity_id text NOT NULL,
  v           integer NOT NULL,
  efforts     jsonb NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, activity_id),
  FOREIGN KEY (user_id, activity_id) REFERENCES health.synced_activities (user_id, activity_id) ON DELETE CASCADE
);
