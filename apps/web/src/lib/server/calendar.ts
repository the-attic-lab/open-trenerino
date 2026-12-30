/** The calendar of one person: the workouts (training) and what Garmin has (activities, planned events), read live. */
import { instantIn, type Ctx } from '#lib/kit/index.ts';
import { normalizeEntry, sortEntries, type SharedEntry } from '#lib/kit/calendar.ts';
import { calendar as training } from '#lib/training/calendar.server.ts';
import { calendar as health } from '#lib/health/calendar.server.ts';
import { groupsOf, pairKey, type Facts } from '#lib/training/links.ts';
import { overridesOf } from '#lib/training/links.server.ts';

/** `joined`: the ids of the other entries shown as this one (the same workout on the Garmin calendar, its activity). */
export type CalendarItem = SharedEntry & { day: string; time: string | null; part: 'training' | 'health'; done: boolean; joined?: string[] };

export async function calendarDays(ctx: Ctx, first: string, last: string): Promise<CalendarItem[]> {
  const { out, facts } = await entriesOf(ctx, first, last);
  return sortEntries(joinSame(out, groupsOf(facts, await ctx.db((sql) => overridesOf(sql, ctx.userId)))), process.env.TZ || 'UTC');
}

/** What Garmin has on a workout's day, and whether each is shown as that workout (and whether a person chose so). */
export async function garminOfDay(ctx: Ctx, sessionId: string, day: string) {
  const { out, facts } = await entriesOf(ctx, day, day);
  const overrides = await ctx.db((sql) => overridesOf(sql, ctx.userId));
  const mine = groupsOf(facts, overrides).find((g) => g.includes(sessionId)) ?? [];
  return out
    .filter((i) => i.part === 'health' && i.day === day)
    .map((i) => ({ id: i.id, title: i.title, note: i.note ?? '', time: i.time, kind: i.id.startsWith('a:') ? ('activity' as const) : ('planned' as const), joined: mine.includes(i.id), chosen: overrides.get(pairKey(sessionId, i.id)) ?? null }));
}

async function entriesOf(ctx: Ctx, first: string, last: string) {
  const timeZone = process.env.TZ || 'UTC';
  const range = { from: instantIn(first, '00:00', timeZone), to: instantIn(last, '23:59', timeZone), timeZone };
  const parts = [
    { id: 'training' as const, cal: training },
    { id: 'health' as const, cal: health }
  ];
  const out: CalendarItem[] = [];
  const facts: Facts[] = [];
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
      const m = (raw as { match?: { family?: string | null; distanceM?: number | null; activityRef?: string | null } }).match;
      const kind = p.id === 'training' ? 'session' : String(e.id).startsWith('a:') ? 'activity' : 'planned';
      facts.push({ id: e.id, kind, day, title: e.title, family: m?.family ?? null, distanceM: m?.distanceM ?? null, activityRef: m?.activityRef ?? null });
    }
  }
  return { out, facts };
}

/**
 * One card a workout: the plan (or else the Garmin calendar's entry) gives the title and opens the workout, the
 * activity gives the time, the numbers and that it is done.
 */
export function joinSame(items: CalendarItem[], groups: string[][]): CalendarItem[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const gone = new Set<string>();
  const merged: CalendarItem[] = [];
  for (const g of groups) {
    const members = g.map((id) => byId.get(id)!).filter(Boolean);
    const session = members.find((m) => m.part === 'training');
    const activity = members.find((m) => m.id.startsWith('a:'));
    const planned = members.find((m) => m.id.startsWith('p:'));
    const head = session ?? planned ?? activity!;
    for (const m of members) gone.add(m.id);
    merged.push({
      ...head,
      ...(activity ? { allDay: activity.allDay, start: activity.start, end: activity.end, time: activity.time, note: activity.note ?? head.note } : {}),
      done: members.some((m) => m.done),
      href: session?.href ?? activity?.href ?? head.href,
      joined: members.filter((m) => m !== head).map((m) => m.id)
    });
  }
  return [...items.filter((i) => !gone.has(i.id)), ...merged];
}
