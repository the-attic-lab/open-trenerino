-- 005: a person's (or the coach's) own choice that a workout and a Garmin entry of its day are one (joined true)
-- or not (false), over what the app works out by itself (lib/training/links.ts). other_id is "a:<activity>" or
-- "p:<Garmin calendar event>".
CREATE TABLE training.session_links (
  user_id    text NOT NULL REFERENCES app.users(id) ON DELETE CASCADE,
  session_id text NOT NULL REFERENCES training.sessions(id) ON DELETE CASCADE,
  other_id   text NOT NULL CHECK (other_id ~ '^[ap]:'),
  joined     boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, session_id, other_id)
);
