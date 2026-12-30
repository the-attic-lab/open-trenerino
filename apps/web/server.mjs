#!/usr/bin/env node
/**
 * Production entry: the SvelteKit handler (pages, the MCP server and its OAuth). PUBLIC_URL is the address people
 * open the app at; form posts from another one are refused.
 *
 * A second port (MCP_PORT, 4501) answers only the MCP server and the OAuth endpoints an AI app's servers call,
 * never a page: it is the one to put on the internet (Tailscale Funnel, a proxy) while the app stays private.
 * Its public address is MCP_PUBLIC_URL.
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4500);
const HOST = process.env.HOST ?? '0.0.0.0';
const PUBLIC = (process.env.PUBLIC_URL ?? '').replace(/\/$/, '');
// Forms are checked against the address people open the app at.
if (PUBLIC && !process.env.ORIGIN) process.env.ORIGIN = PUBLIC;
// @ts-ignore: made by `npm run build`
const { handler } = await import('./build/handler.js');

/**
 * SvelteKit refuses form posts whose Origin is not the app's. The OAuth endpoints that the AI client's
 * servers call (token, register, revoke) use no cookies, so any Origin is fine there.
 */
const OAUTH_API = new Set(['/oauth/token', '/oauth/register', '/oauth/revoke']);

/** What the public port answers (lib/mcp/paths.js isMcpPath; copied, as this file imports nothing of the source). */
const MCP_ONLY = (/** @type {string} */ p) =>
  p === '/mcp' || OAUTH_API.has(p) || /^\/\.well-known\/oauth-(protected-resource|authorization-server)(\/mcp)?$/.test(p);
const MCP_PORT = Number(process.env.MCP_PORT ?? 4501);

const server = createServer((req, res) => {
  // Behind Tailscale (ADDRESS_HEADER=X-Forwarded-For) a request straight to the port has no such header: its own address then.
  req.headers['x-forwarded-for'] ??= req.socket.remoteAddress ?? '';
  if (req.method === 'POST' && PUBLIC && OAUTH_API.has(new URL(req.url ?? '/', 'http://local').pathname)) req.headers.origin = PUBLIC;
  handler(req, res);
});
const mcp = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://local').pathname;
  if (!MCP_ONLY(path)) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex, nofollow' }).end('Not found');
    return;
  }
  // Bearer tokens only here: no session of the app, and the form check has nothing to protect.
  delete req.headers.cookie;
  if (req.method === 'POST' && PUBLIC) req.headers.origin = PUBLIC;
  handler(req, res);
});
for (const s of [server, mcp]) s.on('upgrade', (_req, socket) => socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'));
server.listen(PORT, HOST, () => console.log(`Listening on http://${HOST}:${PORT}`));
if (MCP_PORT) mcp.listen(MCP_PORT, HOST, () => console.log(`MCP only on http://${HOST}:${MCP_PORT}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { mcp.close(); server.close(() => process.exit(0)); });
