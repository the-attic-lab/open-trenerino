/** Reads behind the years of running and the page of one year, always of one person. */
import type { Sql } from '#lib/kit/index.ts';
import { itemsOf, type ExerciseItem } from '#lib/training/model.ts';
import { extractValue, specOf } from './metrics';
import { RUN_SPORTS } from './tiles';
import { bestEfforts, effortsFromRaw, EFFORTS_V, type Efforts, type Run } from './years';

/** Best efforts of the runs that have none yet (or an older computation), a few at a time. */
export async function ensureEfforts(sql: Sql, userId: string): Promise<void> {
  for (let round = 0; round < 200; round++) {
    const rows = await sql<{ activity_id: string; streams: Record<string, unknown>; distance_m: number | null }[]>`
      SELECT s.activity_id, s.streams, a.distance_m FROM health.synced_activity_streams s
      JOIN health.synced_activities a ON a.user_id = s.user_id AND a.activity_id = s.activity_id
      WHERE s.user_id = ${userId} AND a.sport = ANY(${RUN_SPORTS}) AND (s.efforts IS NULL OR s.efforts_v IS DISTINCT FROM ${EFFORTS_V})
      LIMIT 20`;
    if (!rows.length) return;
    for (const r of rows) {
      const e = bestEfforts(r.streams, r.distance_m);
      await sql`UPDATE health.synced_activity_streams SET efforts = ${sql.json(e)}, efforts_v = ${EFFORTS_V}
                WHERE user_id = ${userId} AND activity_id = ${r.activity_id}`;
    }
  }
}

/** Every run, oldest first, with its best efforts. */
export async function runsOf(sql: Sql, userId: string): Promise<Run[]> {
  await ensureEfforts(sql, userId);
  const rows = await sql<{ id: string; day: string; distance_m: number | null; duration_s: number | null; efforts: Efforts | null; splits: Record<string, unknown> | null }[]>`
    SELECT a.activity_id AS id, left(a.start_time_local, 10) AS day, a.distance_m, a.duration_s, s.efforts,
           jsonb_build_object('fastestSplit_5000', a.raw->'fastestSplit_5000', 'fastestSplit_10000', a.raw->'fastestSplit_10000',
                              'fastestSplit_21098', a.raw->'fastestSplit_21098') AS splits
    FROM health.synced_activities a
    LEFT JOIN health.synced_activity_streams s ON s.user_id = a.user_id AND s.activity_id = a.activity_id
    WHERE a.user_id = ${userId} AND a.sport = ANY(${RUN_SPORTS}) AND a.distance_m > 0
    ORDER BY a.start_time_local`;
  return rows.map((r) => ({
    id: r.id,
    day: r.day,
    distanceM: r.distance_m ?? 0,
    seconds: r.duration_s ?? 0,
    efforts: r.efforts && Object.keys(r.efforts).length ? r.efforts : effortsFromRaw(r.splits)
  }));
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
  const [metrics, weights] = await Promise.all([
    sql<{ metric: string; day: Date | string; data: unknown }[]>`
      SELECT metric, day, data FROM health.synced_metric_days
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
