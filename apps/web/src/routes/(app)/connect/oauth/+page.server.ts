import { withCtx } from '#lib/server/ctx.ts';
import { syncCall, SyncUnavailable } from '#lib/server/sync-client.ts';
/**
 * Where Strava and Withings send the browser back after "Allow" (the redirect of the person's own API app). The
 * sync service, which started this sign-in, trades the code for tokens; the client secret never reaches here.
 */

const STATE = /^[A-Za-z0-9_-]{16,80}$/;
const NAMES: Record<string, string> = { strava: 'Strava', withings: 'Withings' };

export const load = withCtx(async ({ url }, ctx) => {
  const state = url.searchParams.get('state') ?? '';
  const code = url.searchParams.get('code');
  const refused = url.searchParams.get('error');
  if (!STATE.test(state) || (!code && !refused)) return { result: 'invalid' as const, provider: null };
  try {
    const r = await syncCall<{ status: string; provider?: string }>('/oauth/finish', { user: ctx.userId, state, code: code?.slice(0, 500) ?? null, error: refused });
    const provider = NAMES[r.provider ?? ''] ?? null;
    if (r.status === 'connected') return { result: 'ok' as const, provider };
    if (r.status === 'refused') return { result: 'refused' as const, provider };
    if (r.status === 'error') return { result: 'error' as const, provider };
    return { result: 'unknown' as const, provider: null };
  } catch (e) {
    if (e instanceof SyncUnavailable) return { result: 'error' as const, provider: null };
    throw e;
  }
});
