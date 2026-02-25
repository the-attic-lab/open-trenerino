-- 001: people, sessions, invitations and the AI connection. Later changes are new numbered files.
CREATE SCHEMA IF NOT EXISTS app;

-- Everyone at home has an account of their own. The first one becomes the administrator and closes sign-up;
-- the others join through an invitation link.
CREATE TABLE app.users (
  id             text PRIMARY KEY,
  email          text NOT NULL,
  name           text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  password_hash  text NOT NULL,
  role           text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  language       text,
  time_zone      text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  disabled_at    timestamptz
);
CREATE UNIQUE INDEX users_email_idx ON app.users (lower(email));

-- Web sessions. id is "h:" + hex SHA-256 of the httpOnly cookie, so a copy of the database holds no working sign-in.
CREATE TABLE app.sessions (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES app.users (id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  user_agent  text
);
CREATE INDEX sessions_user_idx ON app.sessions (user_id);

-- A link that lets one more person make an account, valid for 7 days, used once. Only its hash is kept.
CREATE TABLE app.invitations (
  hash        text PRIMARY KEY,
  created_by  text REFERENCES app.users (id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_by     text REFERENCES app.users (id) ON DELETE SET NULL,
  used_at     timestamptz
);

-- Small settings of one person (the weekly goal, ...), as text per key.
CREATE TABLE app.user_settings (
  user_id     text NOT NULL REFERENCES app.users (id) ON DELETE CASCADE,
  key         text NOT NULL,
  value       text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

-- Settings of the whole server, as JSON per key.
CREATE TABLE app.settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- The AI coach (MCP) --------------------------------------------------------------------------------------
-- Two ways in, both a bearer token that acts as its owner: a personal token made in the account (Claude Code
-- and other local clients) and an OAuth connection (claude.ai). Only SHA-256 hashes are stored.

CREATE TABLE app.mcp_tokens (
  hash          text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES app.users (id) ON DELETE CASCADE,
  name          text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  can_write     boolean NOT NULL DEFAULT false,
  hint          text NOT NULL,                     -- the last 4 characters, to tell tokens apart
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz
);
CREATE INDEX mcp_tokens_user_idx ON app.mcp_tokens (user_id);

CREATE TABLE app.oauth_clients (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  redirect_uris text[] NOT NULL,
  secret_hash   text,                              -- NULL: a public client (PKCE only)
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- One approved connection of one person. Removing it in the account ends it at once.
CREATE TABLE app.oauth_grants (
  id            text PRIMARY KEY,
  client_id     text NOT NULL REFERENCES app.oauth_clients (id) ON DELETE CASCADE,
  user_id       text NOT NULL REFERENCES app.users (id) ON DELETE CASCADE,
  can_write     boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  expires_at    timestamptz NOT NULL DEFAULT now() + interval '180 days'
);
CREATE INDEX oauth_grants_user_idx ON app.oauth_grants (user_id);

-- Authorization codes (single use, minutes) and access/refresh tokens, all hashed.
CREATE TABLE app.oauth_tokens (
  hash           text PRIMARY KEY,
  kind           text NOT NULL CHECK (kind IN ('code', 'access', 'refresh')),
  grant_id       text NOT NULL REFERENCES app.oauth_grants (id) ON DELETE CASCADE,
  redirect_uri   text,
  code_challenge text,
  expires_at     timestamptz NOT NULL,
  used_at        timestamptz
);
CREATE INDEX oauth_tokens_grant_idx ON app.oauth_tokens (grant_id);
CREATE INDEX oauth_tokens_expires_idx ON app.oauth_tokens (expires_at);

-- What the AI did: one row per tools/call, without arguments or results.
CREATE TABLE app.tool_calls (
  id        bigserial PRIMARY KEY,
  at        timestamptz NOT NULL DEFAULT now(),
  user_id   text NOT NULL REFERENCES app.users (id) ON DELETE CASCADE,
  client    text,
  tool      text NOT NULL,
  ok        boolean NOT NULL,
  error     text,
  ms        integer NOT NULL
);
CREATE INDEX tool_calls_user_at_idx ON app.tool_calls (user_id, at DESC);

-- The sync service answers the app on the internal network with this token, which it writes at its start.
CREATE TABLE app.internal (
  key         text PRIMARY KEY,
  value       text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
