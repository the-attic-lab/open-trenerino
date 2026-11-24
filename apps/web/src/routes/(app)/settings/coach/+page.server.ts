/**
 * The AI coach: any model that speaks MCP. An AI app on the web (Claude, ChatGPT) connects to the address and the
 * person allows it on /oauth/authorize; a client on a computer (Claude Code, Gemini CLI, Codex) gets a personal
 * token here. Both act as this person; writes only when allowed.
 */
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { tFor } from '#lib/i18n/index.ts';
import { publicBase } from '#lib/mcp/oauth.ts';
import { createToken, listConnections, recentToolCalls, removeConnection } from '#lib/mcp/oauth.server.ts';

export const load: PageServerLoad = async ({ locals, url }) => ({
  address: `${publicBase(url)}/mcp`,
  https: publicBase(url).startsWith('https://'),
  connections: await listConnections(locals.user!.id),
  calls: await recentToolCalls(locals.user!.id, 20)
});

export const actions: Actions = {
  token: async ({ request, locals }) => {
    const f = await request.formData();
    const name = String(f.get('name') ?? '').trim();
    if (!name) return fail(400, { error: tFor(locals.lang)('Name the token after the program that will use it.') });
    return { token: await createToken(locals.user!.id, name, f.get('write') === 'on'), name };
  },
  remove: async ({ request, locals }) => {
    await removeConnection(locals.user!.id, String((await request.formData()).get('id') ?? ''));
    return { removed: true };
  }
};
