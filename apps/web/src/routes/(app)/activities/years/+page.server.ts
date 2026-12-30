/** The years of running: one row a year with a run, newest first. */
import { withCtx } from '#lib/server/ctx.ts';
import { entriesOf, runsOf } from '#lib/health/years.server.ts';

export const load = withCtx(async (_e, ctx) => {
  const runs = await ctx.db(async (sql) => runsOf(sql, ctx.userId, await entriesOf(sql, ctx.userId)));
  const by = new Map<number, { year: number; distanceM: number; runs: number; seconds: number; best10k: number | null }>();
  for (const r of runs) {
    const y = Number(r.day.slice(0, 4));
    const row = by.get(y) ?? { year: y, distanceM: 0, runs: 0, seconds: 0, best10k: null };
    row.distanceM += r.distanceM;
    row.runs++;
    row.seconds += r.seconds;
    const e = r.efforts['10k'];
    if (e && (row.best10k == null || e < row.best10k)) row.best10k = e;
    by.set(y, row);
  }
  const years = [...by.values()].sort((a, b) => b.year - a.year);
  return { years, current: new Date().getFullYear(), first: years.at(-1)?.year ?? null };
});
