/**
 * Training on the calendar: the workouts of the active plan and
 * those of no plan, timed when they have a time, else all day. On the calendar it is one source
 * ("Training Plans"), so it can be switched on or off there.
 */
import { dayIn, instantIn, type CalendarEntry, type ExtCalendar } from '#lib/kit/index.ts';
import { sessionsIn } from '#lib/training/db.server.ts';
import { itemsLine, minutesOf, SPORT_LABELS } from '#lib/training/model.ts';

export const calendar: ExtCalendar = {
  async entries(ctx, range) {
    if (!ctx.userId) return [];
    const t = ctx.t;
    const first = dayIn(new Date(range.from.getTime() - 86_400_000), range.timeZone);
    const last = dayIn(new Date(range.to.getTime() + 86_400_000), range.timeZone);
    const sessions = await ctx.db((sql) => sessionsIn(sql, ctx.userId, first, last, { limit: 1000, visible: true }));
    return sessions.map((s): CalendarEntry => {
      const what = itemsLine(s.items, t);
      const minutes = minutesOf(s);
      const status = s.status === 'skipped' ? t('skipped') : '';
      const line = what || s.description?.split('\n')[0] || '';
      const note = [status, line, minutes && !/\bmin\b/.test(line) ? `${minutes} min` : '']
        .filter(Boolean)
        .join(' · ');
      const distanceM = s.items.reduce((a, i) => a + (i.kind === 'cardio' ? (i.distance_m ?? 0) : 0), 0) || null;
      const match = { family: s.sport, distanceM, activityRef: s.activity_ref };
      const base = { id: s.id, done: s.status === 'done', title: s.title, kind: t(SPORT_LABELS[s.sport]), href: `/workout/${s.id}`, match, ...(note ? { note } : {}) };
      if (!s.time_local) return { ...base, start: s.day };
      const start = instantIn(s.day, s.time_local, range.timeZone);
      return { ...base, start: start.toISOString(), end: new Date(start.getTime() + (minutes ?? 60) * 60_000).toISOString() };
    });
  }
};
