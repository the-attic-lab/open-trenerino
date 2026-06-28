/** The calendar: a week (the default) or a month of workouts, activities and Garmin's planned events. */
import { withCtx } from '#lib/server/ctx.ts';
import { calendarDays } from '#lib/server/calendar.ts';
import { todayIn } from '#lib/kit/index.ts';
import { addDays, isDay, mondayOf } from '#lib/training/model.ts';

export const load = withCtx(async ({ url }, ctx) => {
  const today = todayIn();
  const view = url.searchParams.get('view') === 'month' ? ('month' as const) : ('week' as const);
  const d = url.searchParams.get('d');
  const at = isDay(d) ? d : today;
  let first: string;
  let last: string;
  if (view === 'week') {
    first = mondayOf(at);
    last = addDays(first, 6);
  } else {
    const start = `${at.slice(0, 7)}-01`;
    first = mondayOf(start);
    const next = new Date(Date.UTC(Number(at.slice(0, 4)), Number(at.slice(5, 7)), 1)).toISOString().slice(0, 10);
    last = addDays(mondayOf(addDays(next, -1)), 6);
  }
  return { today, view, at, first, last, entries: await calendarDays(ctx, first, last) };
});
