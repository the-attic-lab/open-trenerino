/**
 * OAuth 2.1 of the MCP server, the database side. An AI client registers itself (POST /oauth/register) and sends
 * the person to /oauth/authorize, an ordinary page of the app: signed in, they allow the connection (read only,
 * or read and write). That makes a grant and a single-use code; the code becomes an access token (1 hour) and a
 * refresh token (90 days, rotated on every use, never past the grant's end). Only SHA-256 hashes are stored.
 */
import type postgres from 'postgres';
import { db } from '#lib/server/db.ts';
import { ACCESS_TTL_S, CODE_TTL_S, randomToken, redirectHosts, REFRESH_TTL_S, scopeFor, sha256, validRedirectUri } from './oauth';

/** Where codes may go: the AI clients' callbacks, plus MCP_REDIRECT_HOSTS. */
export const allowedRedirectHosts = (): string[] => redirectHosts(process.env.MCP_REDIRECT_HOSTS ?? '');
export const redirectOk = (uri: unknown): uri is string => validRedirectUri(uri, allowedRedirectHosts());

export interface OAuthClient {
  id: string;
  name: string;
  redirectUris: string[];
  confidential: boolean;
}

export class OAuthError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400
  ) {
    super(message);
  }
}

/** Anyone can register: keep the table small. A connection still needs a signed-in person to allow it. */
const MAX_CLIENTS = 200;

export async function registerClient(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
  if (!uris.length || uris.length > 10 || !uris.every(redirectOk))
    throw new OAuthError('invalid_redirect_uri', `redirect_uris: 1-10 https URLs on ${allowedRedirectHosts().join(', ')} (or http on localhost)`);
  const name = String(body.client_name ?? 'MCP client').replace(/[\u0000-\u001f]/g, '').slice(0, 80) || 'MCP client';
  const method = String(body.token_endpoint_auth_method ?? 'none');
  const confidential = method === 'client_secret_post' || method === 'client_secret_basic';
  const [{ n }] = await db()<{ n: number }[]>`SELECT count(*)::int AS n FROM app.oauth_clients`;
  if (n >= MAX_CLIENTS) {
    await db()`DELETE FROM app.oauth_clients c WHERE c.created_at < now() - interval '1 day'
               AND NOT EXISTS (SELECT 1 FROM app.oauth_grants g WHERE g.client_id = c.id)`;
    const [{ m }] = await db()<{ m: number }[]>`SELECT count(*)::int AS m FROM app.oauth_clients`;
    if (m >= MAX_CLIENTS) throw new OAuthError('temporarily_unavailable', 'too many registered clients', 503);
  }
  const id = randomToken('ocl', 18);
  const secret = confidential ? randomToken('ocs') : null;
  await db()`INSERT INTO app.oauth_clients (id, name, redirect_uris, secret_hash)
             VALUES (${id}, ${name}, ${uris as string[]}, ${secret ? sha256(secret) : null})`;
  return {
    client_id: id,
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: name,
    redirect_uris: uris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: confidential ? method : 'none'
  };
}

export async function getClient(id: string): Promise<OAuthClient | null> {
  if (!id || id.length > 100) return null;
  const [row] = await db()<{ id: string; name: string; redirect_uris: string[]; secret_hash: string | null }[]>`
    SELECT id, name, redirect_uris, secret_hash FROM app.oauth_clients WHERE id = ${id}`;
  return row ? { id: row.id, name: row.name, redirectUris: row.redirect_uris, confidential: !!row.secret_hash } : null;
}

/** A confidential client must send its secret; a public one (PKCE only) none. */
export async function clientAuthenticates(id: string, secret: string | null): Promise<boolean> {
  const [row] = await db()<{ secret_hash: string | null }[]>`SELECT secret_hash FROM app.oauth_clients WHERE id = ${id}`;
  if (!row) return false;
  if (!row.secret_hash) return true;
  return !!secret && sha256(secret) === row.secret_hash;
}

/** The person allowed the connection: a grant and its single-use code. */
export async function allow(client: OAuthClient, userId: string, canWrite: boolean, redirectUri: string, challenge: string): Promise<string> {
  const grant = randomToken('ogr', 12);
  const code = randomToken('oco');
  await db().begin(async (tx) => {
    const sql = tx as unknown as postgres.Sql;
    await sql`INSERT INTO app.oauth_grants (id, client_id, user_id, can_write) VALUES (${grant}, ${client.id}, ${userId}, ${canWrite})`;
    await sql`INSERT INTO app.oauth_tokens (hash, kind, grant_id, redirect_uri, code_challenge, expires_at)
              VALUES (${sha256(code)}, 'code', ${grant}, ${redirectUri}, ${challenge}, now() + make_interval(secs => ${CODE_TTL_S}))`;
  });
  return code;
}

export interface TokenSet {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
}

async function issue(grantId: string): Promise<TokenSet> {
  const [g] = await db()<{ can_write: boolean; left_s: number }[]>`
    SELECT g.can_write, extract(epoch FROM g.expires_at - now())::int AS left_s
    FROM app.oauth_grants g JOIN app.users u ON u.id = g.user_id WHERE g.id = ${grantId} AND u.disabled_at IS NULL`;
  if (!g || g.left_s <= 60) throw new OAuthError('invalid_grant', 'this connection has ended; connect again');
  const access = randomToken('oat');
  const refresh = randomToken('ort');
  const accessS = Math.min(ACCESS_TTL_S, g.left_s);
  await db()`INSERT INTO app.oauth_tokens (hash, kind, grant_id, expires_at) VALUES
             (${sha256(access)}, 'access', ${grantId}, now() + make_interval(secs => ${accessS})),
             (${sha256(refresh)}, 'refresh', ${grantId}, now() + make_interval(secs => ${Math.min(REFRESH_TTL_S, g.left_s)}))`;
  return { access_token: access, token_type: 'Bearer', expires_in: accessS, refresh_token: refresh, scope: scopeFor(g.can_write) };
}

/**
 * Takes a code or refresh token once (marks it used) and returns its grant. A code used twice means it leaked:
 * the whole grant goes (RFC 6749 4.1.2), and so does a reused refresh token's.
 */
async function take(kind: 'code' | 'refresh', token: string, clientId: string) {
  const [row] = await db()<{ grant_id: string; client_id: string; redirect_uri: string | null; code_challenge: string | null; used: boolean; expired: boolean }[]>`
    SELECT t.grant_id, g.client_id, t.redirect_uri, t.code_challenge, t.used_at IS NOT NULL AS used, t.expires_at < now() AS expired
    FROM app.oauth_tokens t JOIN app.oauth_grants g ON g.id = t.grant_id
    WHERE t.hash = ${sha256(token)} AND t.kind = ${kind}`;
  if (!row || row.client_id !== clientId) throw new OAuthError('invalid_grant', `unknown ${kind}`);
  if (row.used) {
    await db()`DELETE FROM app.oauth_grants WHERE id = ${row.grant_id}`;
    throw new OAuthError('invalid_grant', `${kind} already used; the connection was removed`);
  }
  if (row.expired) throw new OAuthError('invalid_grant', `${kind} expired`);
  const marked = await db()`UPDATE app.oauth_tokens SET used_at = now() WHERE hash = ${sha256(token)} AND used_at IS NULL RETURNING 1`;
  if (!marked.length) throw new OAuthError('invalid_grant', `${kind} already used`);
  return row;
}

export async function exchangeCode(clientId: string, code: string, redirectUri: string, verifier: string, pkce: (v: string, c: string) => boolean): Promise<TokenSet> {
  const row = await take('code', code, clientId);
  if (row.redirect_uri !== redirectUri) throw new OAuthError('invalid_grant', 'redirect_uri does not match');
  if (!row.code_challenge || !pkce(verifier, row.code_challenge)) throw new OAuthError('invalid_grant', 'PKCE check failed');
  return issue(row.grant_id);
}

export async function refresh(clientId: string, token: string): Promise<TokenSet> {
  const row = await take('refresh', token, clientId);
  return issue(row.grant_id);
}

/** Who a bearer token acts for: an OAuth access token or a personal token made in the account. */
export interface Caller {
  userId: string;
  canWrite: boolean;
  /** The AI client's name (an OAuth connection) or the token's name. */
  client: string;
}

export async function verifyBearer(token: string): Promise<Caller | null> {
  if (token.length > 120) return null;
  if (token.startsWith('oat_')) {
    const [row] = await db()<{ grant_id: string; name: string; user_id: string; can_write: boolean; stale: boolean }[]>`
      SELECT g.id AS grant_id, c.name, g.user_id, g.can_write, (g.last_used_at IS NULL OR g.last_used_at < now() - interval '1 minute') AS stale
      FROM app.oauth_tokens t JOIN app.oauth_grants g ON g.id = t.grant_id JOIN app.oauth_clients c ON c.id = g.client_id
      JOIN app.users u ON u.id = g.user_id
      WHERE t.hash = ${sha256(token)} AND t.kind = 'access' AND t.expires_at > now() AND g.expires_at > now() AND u.disabled_at IS NULL`;
    if (!row) return null;
    if (row.stale) await db()`UPDATE app.oauth_grants SET last_used_at = now() WHERE id = ${row.grant_id}`;
    return { userId: row.user_id, canWrite: row.can_write, client: row.name };
  }
  if (token.startsWith('otk_')) {
    const [row] = await db()<{ user_id: string; name: string; can_write: boolean; stale: boolean }[]>`
      SELECT t.user_id, t.name, t.can_write, (t.last_used_at IS NULL OR t.last_used_at < now() - interval '1 minute') AS stale
      FROM app.mcp_tokens t JOIN app.users u ON u.id = t.user_id WHERE t.hash = ${sha256(token)} AND u.disabled_at IS NULL`;
    if (!row) return null;
    if (row.stale) await db()`UPDATE app.mcp_tokens SET last_used_at = now() WHERE hash = ${sha256(token)}`;
    return { userId: row.user_id, canWrite: row.can_write, client: row.name };
  }
  return null;
}

/** RFC 7009: forget one token (and with a refresh token, its whole connection). Unknown tokens are fine. */
export async function revokeToken(token: string): Promise<void> {
  const [row] = await db()<{ grant_id: string; kind: string }[]>`SELECT grant_id, kind FROM app.oauth_tokens WHERE hash = ${sha256(token)}`;
  if (!row) return;
  if (row.kind === 'refresh') await db()`DELETE FROM app.oauth_grants WHERE id = ${row.grant_id}`;
  else await db()`DELETE FROM app.oauth_tokens WHERE hash = ${sha256(token)}`;
}

// What a person sees and manages in the account -----------------------------------------------------------

export interface Connection {
  id: string;
  kind: 'oauth' | 'token';
  name: string;
  canWrite: boolean;
  createdAt: string;
  lastUsedAt: string | null;
  /** A personal token: its last 4 characters. */
  hint: string | null;
}

export async function listConnections(userId: string): Promise<Connection[]> {
  await db()`DELETE FROM app.oauth_tokens WHERE expires_at < now() - interval '1 day'`;
  await db()`DELETE FROM app.oauth_grants WHERE expires_at < now()`;
  const grants = await db()<{ id: string; name: string; can_write: boolean; created_at: Date; last_used_at: Date | null }[]>`
    SELECT g.id, c.name, g.can_write, g.created_at, g.last_used_at FROM app.oauth_grants g JOIN app.oauth_clients c ON c.id = g.client_id
    WHERE g.user_id = ${userId} AND EXISTS (SELECT 1 FROM app.oauth_tokens t WHERE t.grant_id = g.id AND t.kind <> 'code')
    ORDER BY g.created_at DESC`;
  const tokens = await db()<{ hash: string; name: string; can_write: boolean; created_at: Date; last_used_at: Date | null; hint: string }[]>`
    SELECT hash, name, can_write, created_at, last_used_at, hint FROM app.mcp_tokens WHERE user_id = ${userId} ORDER BY created_at DESC`;
  return [
    ...grants.map((g) => ({ id: g.id, kind: 'oauth' as const, name: g.name, canWrite: g.can_write, createdAt: g.created_at.toISOString(), lastUsedAt: g.last_used_at?.toISOString() ?? null, hint: null })),
    ...tokens.map((t) => ({ id: t.hash, kind: 'token' as const, name: t.name, canWrite: t.can_write, createdAt: t.created_at.toISOString(), lastUsedAt: t.last_used_at?.toISOString() ?? null, hint: t.hint }))
  ];
}

/** A personal token for a local client (Claude Code, Gemini CLI, ...). Shown once; only its hash is kept. */
export async function createToken(userId: string, name: string, canWrite: boolean): Promise<string> {
  const token = randomToken('otk');
  await db()`INSERT INTO app.mcp_tokens (hash, user_id, name, can_write, hint)
             VALUES (${sha256(token)}, ${userId}, ${name.trim().slice(0, 60) || 'Token'}, ${canWrite}, ${token.slice(-4)})`;
  return token;
}

export async function removeConnection(userId: string, id: string): Promise<boolean> {
  const a = await db()`DELETE FROM app.oauth_grants WHERE id = ${id} AND user_id = ${userId} RETURNING 1`;
  const b = await db()`DELETE FROM app.mcp_tokens WHERE hash = ${id} AND user_id = ${userId} RETURNING 1`;
  return a.length + b.length > 0;
}

/** One line per tools/call. Never fails the call itself. Rows older than 90 days go. */
export async function logToolCall(c: { userId: string; client: string; tool: string; ok: boolean; error: string | null; ms: number }): Promise<void> {
  try {
    await db()`INSERT INTO app.tool_calls (user_id, client, tool, ok, error, ms)
               VALUES (${c.userId}, ${c.client.slice(0, 80)}, ${c.tool.slice(0, 200)}, ${c.ok}, ${c.error?.slice(0, 300) ?? null}, ${c.ms})`;
    if (Math.random() < 0.01) await db()`DELETE FROM app.tool_calls WHERE at < now() - interval '90 days'`;
  } catch (e) {
    console.warn(`[mcp] could not log a tool call: ${e instanceof Error ? e.message : e}`);
  }
}

export async function recentToolCalls(userId: string, limit = 30) {
  const rows = await db()<{ at: Date; client: string | null; tool: string; ok: boolean; error: string | null; ms: number }[]>`
    SELECT at, client, tool, ok, error, ms FROM app.tool_calls WHERE user_id = ${userId} ORDER BY at DESC LIMIT ${limit}`;
  return rows.map((r) => ({ ...r, at: r.at.toISOString() }));
}
