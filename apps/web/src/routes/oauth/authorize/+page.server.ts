/**
 * OAuth authorization of an AI client: the person, signed in (hooks.server.ts sends them to /signin first),
 * allows the connection, read only or read and write, or refuses it. Then the browser goes back to the client
 * with a single-use code.
 */
import { error, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { knownScope, redirectWith, WRITE } from '#lib/mcp/oauth.ts';
import { allow, getClient, redirectOk } from '#lib/mcp/oauth.server.ts';

async function ask(p: URLSearchParams) {
  const client = await getClient(p.get('client_id') ?? '');
  if (!client) throw error(400, 'This app is not registered here. Add the connection again in your AI app.');
  const redirectUri = p.get('redirect_uri') ?? (client.redirectUris.length === 1 ? client.redirectUris[0] : '');
  if (!redirectOk(redirectUri) || !client.redirectUris.includes(redirectUri)) throw error(400, 'The return address is not one this app sends codes to.');
  if (p.get('response_type') !== 'code') throw error(400, 'Only the authorization code flow is supported.');
  const challenge = p.get('code_challenge') ?? '';
  if (p.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) throw error(400, 'PKCE (S256) is required.');
  const scope = p.get('scope');
  if (!knownScope(scope)) throw error(400, `Unknown scope: ${scope}`);
  return { client, redirectUri, state: p.get('state') ?? '', challenge, wantsWrite: !scope || scope.split(' ').includes(WRITE) };
}

export const load: PageServerLoad = async ({ url }) => {
  const a = await ask(url.searchParams);
  return { client: a.client.name, returnsTo: new URL(a.redirectUri).host, wantsWrite: a.wantsWrite };
};

export const actions: Actions = {
  allow: async ({ url, request, locals }) => {
    const a = await ask(url.searchParams);
    const form = await request.formData();
    const code = await allow(a.client, locals.user!.id, form.get('write') === 'on', a.redirectUri, a.challenge);
    throw redirect(303, redirectWith(a.redirectUri, { code, state: a.state }), { external: true });
  },
  deny: async ({ url }) => {
    const a = await ask(url.searchParams);
    throw redirect(303, redirectWith(a.redirectUri, { error: 'access_denied', state: a.state }), { external: true });
  }
};
