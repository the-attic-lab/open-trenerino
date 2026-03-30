/** Activities: the running of this week against the last ones, and every activity from Garmin, newest first. */
import { withCtx } from '#lib/server/ctx.ts';
import { activityList, runWeeks, type ActivityKind } from '#lib/health/activities.server.ts';

const PAGE = 40;

export const load = withCtx(async ({ url }, ctx) => {
  const k = url.searchParams.get('kind');
  const kind: ActivityKind = k === 'running' || k === 'other' ? k : 'all';
  const page = Math.max(0, Number(url.searchParams.get('page')) || 0);
  const [list, weeks] = await ctx.db((sql) => Promise.all([activityList(sql, ctx.userId, kind, PAGE, page * PAGE), runWeeks(sql, ctx.userId, 12)]));
  return { kind, page, pages: Math.ceil(list.total.n / PAGE), ...list, weeks };
});
