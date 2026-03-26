import { withCtx } from '#lib/server/ctx.ts';
import { latestReadings, metricSeries, recentSeries, syncStatus } from '#lib/health/health.server.ts';
import { METRIC_KEYS, type MetricKey } from '#lib/health/metrics.ts';

const RANGES = [30, 90, 365];
/** The stat tiles across the top, in reading order. */
const TILES: MetricKey[] = ['sleep', 'hrv', 'body_battery', 'resting_heart_rate', 'stress', 'steps'];

export const load = withCtx(async ({ url }, ctx) => {
  const metricParam = url.searchParams.get('metric') ?? 'hrv';
  const metric: MetricKey = (METRIC_KEYS as string[]).includes(metricParam) ? (metricParam as MetricKey) : 'hrv';
  const daysParam = Number(url.searchParams.get('days'));
  const days = RANGES.includes(daysParam) ? daysParam : 30;
  const p = ctx.userId; // scope "profile": always the viewing profile
  const [latest, series, trends, sync] = await ctx.db((sql) =>
    Promise.all([
      latestReadings(sql, p),
      metricSeries(sql, p, metric, days),
      recentSeries(sql, p, ['training_readiness', ...TILES], 14),
      syncStatus(sql, p)
    ])
  );
  return { latest, series, trends, tiles: TILES, sync, metric, days, ranges: RANGES };
});
