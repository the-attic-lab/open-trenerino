#!/usr/bin/env node
/**
 * Production entry: the SvelteKit handler (pages, the MCP server and its OAuth). PUBLIC_URL is the address people
 * open the app at; form posts from another one are refused.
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

const server = createServer((req, res) => {
  if (req.method === 'POST' && PUBLIC && OAUTH_API.has(new URL(req.url ?? '/', 'http://local').pathname)) req.headers.origin = PUBLIC;
  handler(req, res);
});
server.on('upgrade', (_req, socket) => socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'));
server.listen(PORT, HOST, () => console.log(`Listening on http://${HOST}:${PORT}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.close(() => process.exit(0)));
