/**
 * Garmin, Strava and Withings: their state, sync and history, and the sign-ins. A sign-in goes to the sync service
 * (lib/server/sync-client.ts): the password or client secret passes once and is never stored here.
 */
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { sources } from '#lib/health/sources.server.ts';
import { contextFor } from '#lib/server/ctx.ts';
import { syncCall, SyncUnavailable } from '#lib/server/sync-client.ts';
import { publicBase } from '#lib/mcp/oauth.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
  const ctx = contextFor(locals.user!.id, locals.lang);
  return { sources: await sources.list(ctx), base: publicBase(url) };
};

const unavailable = (t: (s: string) => string) => fail(503, { error: t('The sync service does not answer. Is it running?') });

export const actions: Actions = {
  garmin: async ({ request, locals }) => {
    const ctx = contextFor(locals.user!.id, locals.lang);
    const f = await request.formData();
    const email = String(f.get('email') ?? '');
    try {
      const r = await syncCall<{ status: string; message?: string }>('/garmin/login', {
        user: ctx.userId,
        email,
        password: String(f.get('password') ?? ''),
        mfa: String(f.get('mfa') ?? '')
      });
      if (r.status === 'connected') return { done: ctx.t('Connected to Garmin. The history comes in over the next minutes.') };
      if (r.status === 'mfa') return fail(400, { source: 'garmin', mfa: true, email, error: ctx.t('Garmin sent you a code: type it in and sign in again with the password.') });
      if (r.status === 'invalid') return fail(400, { source: 'garmin', email, error: ctx.t('Garmin did not accept the e-mail, password or code.') });
      return fail(502, { source: 'garmin', email, error: ctx.t('Garmin did not answer: {why}', { why: r.message ?? '' }) });
    } catch (e) {
      if (e instanceof SyncUnavailable) return unavailable(ctx.t);
      throw e;
    }
  },
  connect: async ({ request, locals, url }) => {
    const ctx = contextFor(locals.user!.id, locals.lang);
    const f = await request.formData();
    const provider = String(f.get('provider') ?? '');
    let r: { url?: string; status?: string; message?: string };
    try {
      r = await syncCall('/oauth/start', {
        user: ctx.userId,
        provider,
        client_id: String(f.get('client_id') ?? ''),
        client_secret: String(f.get('client_secret') ?? ''),
        redirect_uri: `${publicBase(url)}/connect/oauth`
      });
    } catch (e) {
      if (e instanceof SyncUnavailable) return unavailable(ctx.t);
      throw e;
    }
    if (!r.url) return fail(400, { source: provider, error: ctx.t('Give the client ID and secret of your API app.') });
    throw redirect(303, r.url, { external: ['https://www.strava.com', 'https://account.withings.com'] });
  },
  disconnect: async ({ request, locals }) => {
    const ctx = contextFor(locals.user!.id, locals.lang);
    const source = String((await request.formData()).get('source') ?? '');
    try {
      if (source === 'garmin') await syncCall('/garmin/disconnect', { user: ctx.userId });
      else await syncCall('/oauth/disconnect', { user: ctx.userId, provider: source });
    } catch (e) {
      if (e instanceof SyncUnavailable) return unavailable(ctx.t);
      throw e;
    }
    return { done: ctx.t('Disconnected.') };
  },
  act: async ({ request, locals }) => {
    const ctx = contextFor(locals.user!.id, locals.lang);
    const f = await request.formData();
    try {
      const done = await sources.act!(ctx, String(f.get('source') ?? ''), String(f.get('action') ?? ''), { date: String(f.get('date') ?? '') || undefined });
      return { done };
    } catch (e) {
      return fail(400, { source: String(f.get('source') ?? ''), error: e instanceof Error ? e.message : String(e) });
    }
  }
};
