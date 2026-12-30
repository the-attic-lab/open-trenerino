/**
 * Reads behind the years and the page of one year, always of one person. Light rows only: the activities without
 * their raw summary or streams, the efforts kept by the background job (efforts.server.ts), the gym's workouts.
 */
import type { Sql } from '#lib/kit/index.ts';
import { itemsOf, type ExerciseItem } from '#lib/training/model.ts';
import { extractValue, specOf } from './metrics';
import { categoryOf, type Category, type Entry, type Run } from './years';

/** Every activity of Garmin and every finished workout of the app, as entries of one kind. */
export async function entriesOf(sql: Sql, userId: string): Promise<Entry[]> {
  const [acts, gym] = await Promise.all([
    sql<{ id: string; sport: string; day: string; distance_m: number | null; duration_s: number | null; elevation_gain_m: number | null }[]>`
      SELECT activity_id AS id, sport, left(start_time_local, 10) AS day, distance_m, duration_s, elevation_gain_m
      FROM health.synced_activities WHERE user_id = ${userId} ORDER BY start_time_local`,
    sql<{ id: string; day: Date | string; minutes: number | null }[]>`
      SELECT id, day, coalesce(duration_min, extract(epoch FROM ((result->>'finished_at')::timestamptz - (result->>'started_at')::timestamptz)) / 60)::float8 AS minutes
      FROM training.sessions
      WHERE user_id = ${userId} AND status = 'done' AND (sport = 'strength' OR items @> '[{"kind":"exercise"}]')`
  ]);
  const out: Entry[] = acts.map((a) => ({
    id: a.id,
    day: a.day,
    category: categoryOf(a.sport),
    distanceM: a.distance_m ?? 0,
    seconds: a.duration_s ?? 0,
    elevationM: a.elevation_gain_m ?? 0,
    href: `/activities/${encodeURIComponent(a.id)}`
  }));
  // A workout logged here and also recorded on the watch the same day counts once.
  const watchStrength = new Set(out.filter((e) => e.category === 'strength').map((e) => e.day));
  for (const g of gym) {
    const day = g.day instanceof Date ? g.day.toISOString().slice(0, 10) : String(g.day).slice(0, 10);
    if (watchStrength.has(day)) continue;
    const m = g.minutes && g.minutes > 0 && g.minutes < 600 ? g.minutes : 60;
    out.push({ id: g.id, day, category: 'strength', distanceM: 0, seconds: Math.round(m * 60), elevationM: 0, href: `/workout/${g.id}` });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

/** Every run with the efforts the background job has worked out so far. */
export async function runsOf(sql: Sql, userId: string, entries?: Entry[]): Promise<Run[]> {
  const list = entries ?? (await entriesOf(sql, userId));
  const rows = await sql<{ activity_id: string; efforts: Run['efforts'] }[]>`
    SELECT activity_id, efforts FROM health.activity_efforts WHERE user_id = ${userId}`;
  const efforts = new Map(rows.map((r) => [r.activity_id, r.efforts]));
  return list
    .filter((e) => e.category === 'running' && e.distanceM > 0)
    .map((e) => ({ id: e.id, day: e.day, distanceM: e.distanceM, seconds: e.seconds, efforts: efforts.get(e.id) ?? {} }));
}

export interface GymYear {
  workouts: number;
  /** The exercise in the most workouts. */
  top: { name: string; times: number } | null;
  /** The heaviest done set. */
  heaviest: { name: string; kg: number; reps: number } | null;
}

/** Finished strength workouts of a year: how many, the most frequent exercise, the heaviest set. */
export async function gymYear(sql: Sql, userId: string, year: number): Promise<GymYear> {
  const rows = await sql`SELECT sport, items, exercises, result, steps, distance_m, duration_min, status FROM training.sessions
                         WHERE user_id = ${userId} AND status = 'done' AND day >= ${`${year}-01-01`} AND day <= ${`${year}-12-31`}`;
  let workouts = 0;
  const count = new Map<string, number>();
  let heaviest: GymYear['heaviest'] = null;
  for (const r of rows) {
    const ex = itemsOf(r).filter((i): i is ExerciseItem => i.kind === 'exercise' && i.unit === 'reps' && i.sets.some((s) => s.done !== false));
    if (!ex.length) continue;
    workouts++;
    for (const name of new Set(ex.map((e) => e.name))) count.set(name, (count.get(name) ?? 0) + 1);
    for (const e of ex)
      for (const s of e.sets) {
        if (!s.kg || !s.reps || s.done === false) continue;
        if (!heaviest || s.kg > heaviest.kg || (s.kg === heaviest.kg && s.reps > heaviest.reps)) heaviest = { name: e.name, kg: s.kg, reps: s.reps };
      }
  }
  const topEntry = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  return { workouts, top: topEntry ? { name: topEntry[0], times: topEntry[1] } : null, heaviest };
}

export interface HealthYear {
  /** Resting heart rate: the first and the last month with data, averages. */
  rhr: { first: number; last: number; lastMonth: number } | null;
  /** Average sleep, seconds. */
  sleepS: number | null;
  /** The first and the last weigh-in. */
  weight: { first: number; last: number } | null;
}

export async function healthYear(sql: Sql, userId: string, year: number): Promise<HealthYear> {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  // only the two numbers, not the whole day of Garmin's answer
  const [metrics, weights] = await Promise.all([
    sql<{ metric: string; day: Date | string; data: unknown }[]>`
      SELECT metric, day, CASE metric WHEN 'sleep' THEN jsonb_build_object('dailySleepDTO', jsonb_build_object('sleepTimeSeconds', coalesce(data->'dailySleepDTO'->'sleepTimeSeconds', data->'data'->'dailySleepDTO'->'sleepTimeSeconds')))
                                      ELSE jsonb_build_object('restingHeartRate', coalesce(data->'restingHeartRate', data->'data'->'restingHeartRate')) END AS data
      FROM health.synced_metric_days
      WHERE user_id = ${userId} AND metric IN ('resting_heart_rate', 'sleep') AND has_value AND day BETWEEN ${from} AND ${to}`,
    sql<{ day: Date | string; kg: number }[]>`
      SELECT day, avg(weight_kg)::float8 AS kg FROM health.synced_weight
      WHERE user_id = ${userId} AND day BETWEEN ${from} AND ${to} GROUP BY day ORDER BY day`
  ]);
  const month = (d: Date | string) => (d instanceof Date ? d.getUTCMonth() : Number(String(d).slice(5, 7)) - 1);
  const rhrByMonth = new Map<number, number[]>();
  const sleep: number[] = [];
  const rhrSpec = specOf('resting_heart_rate')!;
  const sleepSpec = specOf('sleep')!;
  for (const m of metrics) {
    if (m.metric === 'resting_heart_rate') {
      const v = extractValue(rhrSpec, m.data);
      if (v) rhrByMonth.set(month(m.day), [...(rhrByMonth.get(month(m.day)) ?? []), v]);
    } else {
      const v = extractValue(sleepSpec, m.data);
      if (v) sleep.push(v);
    }
  }
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const months = [...rhrByMonth.keys()].sort((a, b) => a - b);
  return {
    rhr: months.length ? { first: avg(rhrByMonth.get(months[0])!), last: avg(rhrByMonth.get(months.at(-1)!)!), lastMonth: months.at(-1)! } : null,
    sleepS: sleep.length ? avg(sleep) : null,
    weight: weights.length ? { first: weights[0].kg, last: weights.at(-1)!.kg } : null
  };
}

export type { Category };
