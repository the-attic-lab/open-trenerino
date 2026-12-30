/**
 * OAuth 2.1 of the MCP server, the pure parts: PKCE, redirect URI rules, the public base URL and the discovery
 * documents. Unit-tested; the database side is oauth.server.ts.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { NAME } from '#lib/brand.ts';

/** What a connection may do: read (overviews, read-only tools) and, when the owner allows it, write. */
export const READ = 'mcp:read';
export const WRITE = 'mcp:write';
export const SCOPES = [READ, WRITE];
export const CODE_TTL_S = 5 * 60;
export const ACCESS_TTL_S = 60 * 60;
export const REFRESH_TTL_S = 90 * 24 * 3600;

/** A requested scope string is fine when every part is one we know (the person picks the real one). */
export const knownScope = (scope: string | null): boolean =>
  !scope || scope.split(' ').every((s) => s === '' || SCOPES.includes(s));

/** The scope a grant gets from the person's choice: read only, or read and write. */
export const scopeFor = (write: boolean): string => (write ? `${READ} ${WRITE}` : READ);
export const canWrite = (scope: string): boolean => scope.split(' ').includes(WRITE);

export const sha256 = (s: string): string => createHash('sha256').update(s).digest('base64url');
export const randomToken = (prefix: string, bytes = 32): string => `${prefix}_${randomBytes(bytes).toString('base64url')}`;

/** PKCE S256: base64url(sha256(verifier)) must equal the challenge. Plain is not accepted. */
export function pkceMatches(verifier: string, challenge: string): boolean {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || !challenge) return false;
  const a = Buffer.from(sha256(verifier));
  const b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Hosts a code may go back to over https: the callbacks of the AI apps that connect from the web (Claude,
 * ChatGPT). Anything else would let whoever registers a client collect a code the person approved for one of
 * them. Command-line clients (Claude Code, Gemini CLI, Codex) use http on this computer, allowed below. More
 * hosts: MCP_REDIRECT_HOSTS in .env, comma-separated.
 */
export const REDIRECT_HOSTS = ['claude.ai', 'claude.com', 'chatgpt.com', 'chat.openai.com'];

export function redirectHosts(extra = ''): string[] {
  return [...REDIRECT_HOSTS, ...extra.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean)];
}

/**
 * Where a client may send the code back: https on an allowed host (claude.ai's callback), or http on the
 * loopback (Claude Code, MCP inspectors on this computer). No fragments, no credentials in the URL.
 */
export function validRedirectUri(uri: unknown, hosts: string[] = REDIRECT_HOSTS): uri is string {
  if (typeof uri !== 'string' || uri.length > 500) return false;
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    return false;
  }
  if (u.hash || u.username || u.password) return false;
  if (u.protocol === 'https:') return hosts.includes(u.hostname.toLowerCase());
  return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
}

/** The address of the app as people and AI clients reach it: PUBLIC_URL, else the address of this request. */
export function publicBase(url: URL, configured = process.env.PUBLIC_URL ?? ''): string {
  try {
    if (configured) return new URL(configured).origin;
  } catch {
    // a broken PUBLIC_URL: fall back to the request's own address
  }
  return url.origin;
}

/**
 * The address AI apps reach the MCP server at: MCP_PUBLIC_URL (the public port, server.mjs), else the app's own.
 * The app itself, and with it the authorize page, may stay private: the browser that allows the app is yours.
 */
export function mcpBase(url: URL, configured = process.env.MCP_PUBLIC_URL ?? ''): string {
  try {
    if (configured) return new URL(configured).origin;
  } catch {
    // a broken MCP_PUBLIC_URL: the app's address
  }
  return publicBase(url);
}

/** RFC 9728: what /mcp is and who issues its tokens. */
export const resourceMetadata = (base: string) => ({
  resource: `${base}/mcp`,
  authorization_servers: [base],
  scopes_supported: SCOPES,
  bearer_methods_supported: ['header'],
  resource_name: NAME
});

/** RFC 8414: the endpoints. The authorize page is the app's (`app`), the rest where the MCP server is. */
export const authServerMetadata = (base: string, app = base) => ({
  issuer: base,
  authorization_endpoint: `${app}/oauth/authorize`,
  token_endpoint: `${base}/oauth/token`,
  registration_endpoint: `${base}/oauth/register`,
  revocation_endpoint: `${base}/oauth/revoke`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
  scopes_supported: SCOPES
});

/** `Authorization: Basic base64(id:secret)` -> [id, secret]. */
export function basicAuth(header: string | null): [string, string] | null {
  if (!header?.startsWith('Basic ')) return null;
  const raw = Buffer.from(header.slice(6), 'base64').toString('utf8');
  const i = raw.indexOf(':');
  if (i < 1) return null;
  return [decodeURIComponent(raw.slice(0, i)), decodeURIComponent(raw.slice(i + 1))];
}

/** The redirect back to the client: code (or error) and state on its URI, which may carry a query. */
export function redirectWith(uri: string, params: Record<string, string | undefined>): string {
  const u = new URL(uri);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') u.searchParams.set(k, v);
  return u.toString();
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]);
