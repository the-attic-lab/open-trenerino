/**
 * The MCP server and the API side of its OAuth: hooks.server.ts keeps these away from sessions. The authorize
 * page (/oauth/authorize) is an ordinary page of the app: the person signs in and allows the connection there.
 * Plain JS: server.mjs imports nothing of the build.
 */

/** @param {string} p a URL path */
export function isMcpPath(p) {
  return p === '/mcp' || isOAuthApi(p) || /^\/\.well-known\/oauth-(protected-resource|authorization-server)(\/mcp)?$/.test(p);
}

/**
 * The OAuth endpoints a client's server calls (form posts without an Origin, or from another one). They use no
 * cookies, so SvelteKit's check of the Origin has nothing to protect there.
 * @param {string} p
 */
export const isOAuthApi = (p) => p === '/oauth/token' || p === '/oauth/register' || p === '/oauth/revoke';

/** A browser-based MCP client may call all of the above from another origin: bearer tokens only, no cookies. */
export const isCorsPath = isMcpPath;

export const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'www-authenticate, mcp-session-id, mcp-protocol-version',
  'access-control-max-age': '86400'
};
