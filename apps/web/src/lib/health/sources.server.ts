/**
 * The Connections page: Garmin with its sync state and progress, Strava and Withings, and the actions the page
 * offers. The web app never talks to them itself: an action queues a row in health.sync_requests and the sync
 * service runs it within seconds; signing in goes through the sync service (lib/server/sync-client.ts).
 */
import { todayIn, type ExtSources } from '#lib/kit/index.ts';
import { providerSource, type Provider } from '#lib/health/connectors.ts';
import { providerInfo, requestSync, setOption } from '#lib/health/connectors.server.ts';
import { syncOverview } from '#lib/health/sync.server.ts';
import { describeSync, garminSource, longDay, olderLimit, WHOLE } from '#lib/health/sync.ts';


export const sources: ExtSources = {
  async list(ctx) {
    const p = ctx.userId;
    const o = await ctx.db((sql) => syncOverview(sql, p));
    const today = todayIn();
    const garmin = garminSource(o, today, Date.now(), ctx.t);
    if (garmin.state !== 'not_connected') garmin.sync = describeSync(o, Date.now(), ctx.t);
    const [strava, withings] = await ctx.db((sql) => Promise.all([providerInfo(sql, p, 'strava'), providerInfo(sql, p, 'withings')]));
    return [garmin, providerSource('strava', strava, ctx.t), providerSource('withings', withings, ctx.t)];
  },

  async act(ctx, source, action, input) {
    const p = ctx.userId;
    if (source === 'strava' || source === 'withings') {
      const provider = source as Provider;
      if (action === 'sync-now') {
        await ctx.db((sql) => requestSync(sql, p, provider));
        return ctx.t('Sync queued: it starts within a few seconds.');
      }
      if (provider === 'withings' && (action === 'garmin-on' || action === 'garmin-off')) {
        const on = action === 'garmin-on';
        await ctx.db((sql) => setOption(sql, p, 'withings_to_garmin', { on, since: new Date().toISOString() }));
        return on ? ctx.t('New Withings weigh-ins now go to Garmin too.') : ctx.t('Withings weigh-ins no longer go to Garmin.');
      }
      throw new Error(ctx.t('Unknown action.'));
    }
    if (source !== 'garmin') throw new Error(ctx.t('Unknown account.'));
    if (action !== 'sync-now' && action !== 'fetch-older' && action !== 'sync-all') throw new Error(ctx.t('Unknown action.'));
    const kind = action === 'sync-now' ? 'incremental' : 'backfill';
    const since = action === 'fetch-older' ? input.date : action === 'sync-all' ? WHOLE : undefined;
    if (since && action === 'fetch-older') {
      const o = await ctx.db((sql) => syncOverview(sql, p));
      const limit = olderLimit(o, todayIn());
      if (since > limit) throw new Error(ctx.t('History is already checked back to {day}: pick an earlier day.', { day: longDay(o.historyTo ?? limit, ctx.t.locale) }));
    }
    // A request the service never picked up is replaced, not stacked behind.
    await ctx.db(async (sql) => {
      await sql`DELETE FROM health.sync_requests WHERE user_id = ${p} AND source = 'garmin' AND started_at IS NULL`;
      await sql`
        INSERT INTO health.sync_requests (id, user_id, source, kind, since)
        VALUES (${crypto.randomUUID().replace(/-/g, '')}, ${p}, 'garmin', ${kind}, ${since ?? null})`;
    });
    return kind === 'incremental'
      ? ctx.t('Sync queued: it starts within a few seconds.')
      : action === 'sync-all'
        ? ctx.t('Fetching the whole history: it starts within a few seconds and can take an hour or more.')
        : ctx.t('Fetching data back to {day}: it starts within a few seconds and can take a while.', { day: longDay(since!, ctx.t.locale) });
  }
};
