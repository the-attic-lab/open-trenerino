/**
 * Sign-in: accounts of the household (app.users) and their sessions (app.sessions). The table keeps only a hash
 * of the cookie, so a copy of the database holds no working sign-in. A session lasts SESSION_DAYS from its
 * last use: a browser in use stays signed in, an idle one runs out.
 */
import { createHash, randomBytes } from 'node:crypto';
import { db } from './db';
import { hashPassword, verifyPassword } from './password';

export const SESSION_COOKIE = 'otr_session';
export const SESSION_DAYS = 30;

export type Role = 'admin' | 'member';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  language: string | null;
  timeZone: string | null;
}

/** What the table stores for a cookie value or a token. */
export const hashOf = (s: string): string => `h:${createHash('sha256').update(s).digest('hex')}`;
export const newId = (prefix: string, bytes = 12): string => `${prefix}${randomBytes(bytes).toString('base64url').replace(/[-_]/g, '').slice(0, 16).toLowerCase()}`;

type Row = { id: string; email: string; name: string; role: Role; language: string | null; time_zone: string | null };
const toUser = (r: Row): User => ({ id: r.id, email: r.email, name: r.name, role: r.role, language: r.language, timeZone: r.time_zone });

export async function countUsers(): Promise<number> {
  const [{ n }] = await db()<{ n: number }[]>`SELECT count(*)::int AS n FROM app.users`;
  return n;
}

export async function listUsers(): Promise<(User & { createdAt: string; disabled: boolean })[]> {
  const rows = await db()<(Row & { created_at: Date; disabled_at: Date | null })[]>`
    SELECT id, email, name, role, language, time_zone, created_at, disabled_at FROM app.users ORDER BY created_at`;
  return rows.map((r) => ({ ...toUser(r), createdAt: r.created_at.toISOString(), disabled: !!r.disabled_at }));
}

export async function userById(id: string): Promise<User | null> {
  const [r] = await db()<Row[]>`SELECT id, email, name, role, language, time_zone FROM app.users WHERE id = ${id} AND disabled_at IS NULL`;
  return r ? toUser(r) : null;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 10;

export class AuthError extends Error {}

/** A new account. The first one is the administrator; later ones need an invitation (checked by the caller). */
export async function createUser(input: { email: string; name: string; password: string; language?: string | null }): Promise<User> {
  const email = input.email.trim();
  const name = input.name.trim();
  if (!EMAIL_RE.test(email) || email.length > 200) throw new AuthError('Enter an e-mail address.');
  if (!name || name.length > 60) throw new AuthError('Enter a name of up to 60 characters.');
  if (input.password.length < MIN_PASSWORD) throw new AuthError('Use at least 10 characters.');
  if (input.password.length > 200) throw new AuthError('That is too long.');
  return db().begin(async (sql) => {
    await sql`SELECT pg_advisory_xact_lock(7316403)`;
    const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM app.users`;
    const [taken] = await sql`SELECT 1 FROM app.users WHERE lower(email) = lower(${email})`;
    if (taken) throw new AuthError('An account with this e-mail already exists.');
    const [r] = await sql<Row[]>`
      INSERT INTO app.users (id, email, name, password_hash, role, language)
      VALUES (${newId('u')}, ${email}, ${name}, ${hashPassword(input.password)}, ${n === 0 ? 'admin' : 'member'}, ${input.language ?? null})
      RETURNING id, email, name, role, language, time_zone`;
    return toUser(r);
  });
}

/** The account of an e-mail and password, or null. Takes as long for an unknown address as for a known one. */
export async function checkPassword(email: string, password: string): Promise<User | null> {
  const [r] = await db()<(Row & { password_hash: string })[]>`
    SELECT id, email, name, role, language, time_zone, password_hash FROM app.users
    WHERE lower(email) = lower(${email.trim()}) AND disabled_at IS NULL`;
  const ok = verifyPassword(password, r?.password_hash ?? 'scrypt:00:00');
  return r && ok ? toUser(r) : null;
}

export async function setPassword(userId: string, password: string): Promise<void> {
  if (password.length < MIN_PASSWORD) throw new AuthError('Use at least 10 characters.');
  await db()`UPDATE app.users SET password_hash = ${hashPassword(password)} WHERE id = ${userId}`;
}

export async function createSession(userId: string, userAgent: string | null): Promise<string> {
  const id = randomBytes(32).toString('base64url');
  await db()`INSERT INTO app.sessions (id, user_id, expires_at, user_agent)
             VALUES (${hashOf(id)}, ${userId}, now() + make_interval(days => ${SESSION_DAYS}), ${userAgent?.slice(0, 300) ?? null})`;
  return id;
}

/** The person of a session cookie, and whether the session moved ahead (send the cookie again). */
export async function sessionUser(cookie: string | undefined): Promise<{ user: User; renewed: boolean } | null> {
  if (!cookie || cookie.length > 200) return null;
  const [r] = await db()<(Row & { renewed: boolean })[]>`
    WITH s AS (SELECT s.id, s.user_id, s.expires_at FROM app.sessions s WHERE s.id = ${hashOf(cookie)} AND s.expires_at > now()),
         r AS (UPDATE app.sessions SET expires_at = now() + make_interval(days => ${SESSION_DAYS})
               WHERE id IN (SELECT id FROM s) AND expires_at < now() + make_interval(days => ${SESSION_DAYS - 1}) RETURNING 1)
    SELECT u.id, u.email, u.name, u.role, u.language, u.time_zone, EXISTS (SELECT 1 FROM r) AS renewed
    FROM s JOIN app.users u ON u.id = s.user_id WHERE u.disabled_at IS NULL`;
  return r ? { user: toUser(r), renewed: r.renewed } : null;
}

export async function deleteSession(cookie: string | undefined): Promise<void> {
  if (cookie) await db()`DELETE FROM app.sessions WHERE id = ${hashOf(cookie)}`;
}

/** After a password change: every other device signs in again. */
export async function deleteOtherSessions(userId: string, keep: string | undefined): Promise<number> {
  return (await db()`DELETE FROM app.sessions WHERE user_id = ${userId} AND id <> ${hashOf(keep ?? '')} RETURNING 1`).length;
}

// Invitations ---------------------------------------------------------------------------------------------

export const INVITE_DAYS = 7;

export async function createInvitation(by: string): Promise<string> {
  const code = randomBytes(18).toString('base64url');
  await db()`INSERT INTO app.invitations (hash, created_by, expires_at) VALUES (${hashOf(code)}, ${by}, now() + make_interval(days => ${INVITE_DAYS}))`;
  return code;
}

export async function invitationValid(code: string | null): Promise<boolean> {
  if (!code || code.length > 100) return false;
  const [r] = await db()`SELECT 1 FROM app.invitations WHERE hash = ${hashOf(code)} AND used_at IS NULL AND expires_at > now()`;
  return !!r;
}

/** Marks an invitation used by a new account; false when it was used or ran out meanwhile. */
export async function useInvitation(code: string, userId: string): Promise<boolean> {
  const rows = await db()`UPDATE app.invitations SET used_at = now(), used_by = ${userId}
                          WHERE hash = ${hashOf(code)} AND used_at IS NULL AND expires_at > now() RETURNING 1`;
  return rows.length > 0;
}

export async function openInvitations(): Promise<{ createdAt: string; expiresAt: string }[]> {
  const rows = await db()<{ created_at: Date; expires_at: Date }[]>`
    SELECT created_at, expires_at FROM app.invitations WHERE used_at IS NULL AND expires_at > now() ORDER BY created_at DESC`;
  return rows.map((r) => ({ createdAt: r.created_at.toISOString(), expiresAt: r.expires_at.toISOString() }));
}

export async function cancelInvitations(): Promise<void> {
  await db()`DELETE FROM app.invitations WHERE used_at IS NULL`;
}

/** Access withdrawn: the person cannot sign in, and their sessions and tokens end at once. */
export async function disableUser(id: string): Promise<void> {
  await db().begin(async (sql) => {
    await sql`UPDATE app.users SET disabled_at = now() WHERE id = ${id} AND role <> 'admin'`;
    await sql`DELETE FROM app.sessions WHERE user_id = ${id}`;
    await sql`DELETE FROM app.mcp_tokens WHERE user_id = ${id}`;
    await sql`DELETE FROM app.oauth_grants WHERE user_id = ${id}`;
  });
}

export async function enableUser(id: string): Promise<void> {
  await db()`UPDATE app.users SET disabled_at = NULL WHERE id = ${id}`;
}

// Small per-person settings -----------------------------------------------------------------------------

export const userSetting = {
  async get(userId: string, key: string): Promise<string | null> {
    const [r] = await db()<{ value: string }[]>`SELECT value FROM app.user_settings WHERE user_id = ${userId} AND key = ${key}`;
    return r?.value ?? null;
  },
  async set(userId: string, key: string, value: string): Promise<void> {
    await db()`INSERT INTO app.user_settings (user_id, key, value) VALUES (${userId}, ${key}, ${value})
               ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
  }
};

/** Settings of the whole server (app.settings), each a JSON value. */
export async function serverSetting<T>(key: string, fallback: T): Promise<T> {
  const [r] = await db()<{ value: T }[]>`SELECT value FROM app.settings WHERE key = ${key}`;
  return r ? r.value : fallback;
}
export async function setServerSetting(key: string, value: unknown): Promise<void> {
  await db()`INSERT INTO app.settings (key, value) VALUES (${key}, ${db().json(value as never)})
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

/** Can anyone create an account? On a new server yes (the first becomes the administrator); later only when an administrator allows it. */
export async function signupOpen(): Promise<boolean> {
  return (await countUsers()) === 0 || (await serverSetting<{ open?: boolean }>('signup', {})).open === true;
}
