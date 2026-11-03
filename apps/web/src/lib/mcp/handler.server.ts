/**
 * The MCP server at /mcp: Streamable HTTP without sessions (POST one JSON-RPC message or a batch, get one JSON
 * answer). Works with any MCP client: an AI app from the web connects through OAuth (/oauth/authorize, where the
 * person signs in and allows it), a client on a computer with a personal token from the account
 * (`Authorization: Bearer otk_...`). Without a token: 401 with the protected-resource metadata, where a client
 * starts OAuth.
 */
import { json } from '@sveltejs/kit';
import { publicBase } from './oauth';
import { verifyBearer } from './oauth.server';
import { handleBody } from './protocol';
import { backendFor } from './backend.server';

const MAX_BODY = 1024 * 1024;

async function callerOf(request: Request) {
  const auth = request.headers.get('authorization');
  return auth?.startsWith('Bearer ') ? verifyBearer(auth.slice(7).trim()) : null;
}

function unauthorized(url: URL) {
  const base = publicBase(url);
  return json(
    { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Sign in: connect this server through OAuth, or send a personal token.' } },
    { status: 401, headers: { 'www-authenticate': `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp", scope="mcp:read mcp:write"` } }
  );
}

export async function handleMcp(request: Request, url: URL): Promise<Response> {
  const caller = await callerOf(request);
  if (!caller) return unauthorized(url);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'request too large' } }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = undefined;
  }
  const out = await handleBody(body, backendFor(caller));
  if (out.status === 202) return new Response(null, { status: 202 });
  return json(out.json, { status: out.status, headers: { 'cache-control': 'no-store' } });
}

/** No server-to-client stream and no sessions: GET and DELETE are not offered. Without a token they answer 401. */
export async function notOffered(request: Request, url: URL): Promise<Response> {
  if (!(await callerOf(request))) return unauthorized(url);
  return new Response(null, { status: 405, headers: { allow: 'POST' } });
}
