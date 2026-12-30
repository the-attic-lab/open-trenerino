/** One year of running on one page: the distance by month, records, firsts, the streak, the gym, health. */
import { error } from '@sveltejs/kit';
import { withCtx } from '#lib/server/ctx.ts';
import { gymYear, healthYear, runsOf } from '#lib/health/years.server.ts';
import { firstsIn, longestStreak, nutshell, recordsOf, weekGrid } from '#lib/health/years.ts';

export const load = withCtx(async ({ params }, ctx) => {
  const year = Number(params.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw error(404, ctx.t('No such year.'));
  const [runs, gym, health] = await ctx.db((sql) => Promise.all([runsOf(sql, ctx.userId), gymYear(sql, ctx.userId, year), healthYear(sql, ctx.userId, year)]));
  const inYear = runs.filter((r) => r.day.startsWith(String(year)));
  const prev = runs.filter((r) => r.day.startsWith(String(year - 1)));
  if (!inYear.length && !gym.workouts) throw error(404, ctx.t('No runs in {year}.', { year }));
  const byMonth = (list: typeof runs) => {
    const m = new Array(12).fill(0);
    for (const r of list) m[Number(r.day.slice(5, 7)) - 1] += r.distanceM;
    return m;
  };
  const months = byMonth(inYear);
  const prevMonths = prev.length ? byMonth(prev) : null;
  const distanceM = months.reduce((a, b) => a + b, 0);
  const prevM = prevMonths?.reduce((a, b) => a + b, 0) ?? 0;
  const change = prevM > 0 ? Math.round(((distanceM - prevM) / prevM) * 100) : null;
  const records = recordsOf(year, runs);
  const firsts = firstsIn(year, runs);
  const days = inYear.map((r) => r.day);
  const streak = longestStreak(days);
  return {
    year,
    current: new Date().getFullYear(),
    distanceM,
    runs: inYear.length,
    seconds: inYear.reduce((a, r) => a + r.seconds, 0),
    change,
    months,
    prevMonths,
    records,
    firsts,
    streak,
    weeks: weekGrid(year, days),
    gym,
    health,
    nutshell: nutshell({ year, distanceM, runs: inYear.length, change, records, firsts, streak }, ctx.t)
  };
});
