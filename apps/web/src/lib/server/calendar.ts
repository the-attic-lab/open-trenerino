/** The calendar of one person: the workouts (training) and what Garmin has (activities, planned events), read live. */
import { instantIn, type Ctx } from '#lib/kit/index.ts';
import { normalizeEntry, sortEntries, type SharedEntry } from '#lib/kit/calendar.ts';
import { calendar as training } from '#lib/training/calendar.server.ts';
import { calendar as health } from '#lib/health/calendar.server.ts';

export type CalendarItem = SharedEntry & { day: string; time: string | null; part: 'training' | 'health'; done: boolean };

export async function calendarDays(ctx: Ctx, first: string, last: string): Promise<CalendarItem[]> {
  const timeZone = process.env.TZ || 'UTC';
  const range = { from: instantIn(first, '00:00', timeZone), to: instantIn(last, '23:59', timeZone), timeZone };
  const parts = [
    { id: 'training' as const, cal: training },
    { id: 'health' as const, cal: health }
  ];
  const out: CalendarItem[] = [];
  for (const p of parts) {
    for (const raw of await p.cal.entries(ctx, range)) {
      const e = normalizeEntry(raw, range, { extension: p.id, name: p.id });
      if (!e) continue;
      const at = new Date(e.start);
      const day = e.allDay ? e.start : at.toLocaleDateString('sv-SE', { timeZone });
      const time = e.allDay ? null : at.toLocaleTimeString('sv-SE', { timeZone, hour: '2-digit', minute: '2-digit' });
      // A workout says whether it was done; an activity from Garmin is done by being there.
      const done = p.id === 'health' ? !String(e.id).startsWith('p:') : (raw as { done?: boolean }).done === true;
      out.push({ ...e, day, time, part: p.id, done });
    }
  }
  return sortEntries(out, timeZone);
}
