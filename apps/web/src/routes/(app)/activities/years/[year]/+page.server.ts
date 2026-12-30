/**
 * One year on one page, for one kind of training at a time (?cat=running, cycling, strength, ...; all of them by
 * default when there is no running): the totals, the months, the weeks, the days, the streak; for running the
 * records and firsts; the gym and health where they belong.
 */
import { error } from '@sveltejs/kit';
import { withCtx } from '#lib/server/ctx.ts';
import { effortsPending } from '#lib/health/efforts.server.ts';
import { entriesOf, gymYear, healthYear, runsOf } from '#lib/health/years.server.ts';
import { CATEGORIES, categoriesIn, firstsIn, nutshell, recordsOf, yearView, type Category } from '#lib/health/years.ts';

export const load = withCtx(async ({ params, url }, ctx) => {
  const year = Number(params.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw error(404, ctx.t('No such year.'));
  const { entries, runs, gym, health, pending } = await ctx.db(async (sql) => {
    const entries = await entriesOf(sql, ctx.userId);
    const [runs, gym, health, pending] = await Promise.all([runsOf(sql, ctx.userId, entries), gymYear(sql, ctx.userId, year), healthYear(sql, ctx.userId, year), effortsPending(sql, ctx.userId)]);
    return { entries, runs, gym, health, pending };
  });
  const cats = categoriesIn(entries, year);
  if (!cats[0].count) throw error(404, ctx.t('No training in {year}.', { year }));
  const asked = url.searchParams.get('cat') as Category | null;
  const category: Category = asked && CATEGORIES.includes(asked) && cats.some((c) => c.category === asked) ? asked : cats.some((c) => c.category === 'running') ? 'running' : 'all';
  const view = yearView(entries, year, category);
  const running = category === 'running';
  const records = running ? recordsOf(year, runs) : [];
  const firsts = running ? firstsIn(year, runs) : [];
  const change = view.prevTotals.distanceM > 0 && running ? Math.round(((view.totals.distanceM - view.prevTotals.distanceM) / view.prevTotals.distanceM) * 100) : null;
  return {
    year,
    current: new Date().getFullYear(),
    category,
    cats,
    ...view,
    change,
    records,
    firsts,
    gym: category === 'strength' || category === 'all' ? gym : null,
    health: category === 'all' ? health : null,
    pending: running ? pending : 0,
    nutshell: running
      ? nutshell({ year, distanceM: view.totals.distanceM, runs: view.totals.count, change, records, firsts, streak: view.streak.weeks }, ctx.t)
      : null
  };
});
