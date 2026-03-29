/** The list of activities and the running of the last weeks, always of one person. */
import type { Sql } from '#lib/kit/index.ts';
import { RUN_SPORTS } from './tiles';

export interface ActivityListRow {
  activity_id: string;
  sport: string;
  name: string | null;
  start_time_local: string;
  distance_m: number | null;
  duration_s: number | null;
  elevation_gain_m: number | null;
  avg_hr: number | null;
  training_load: number | null;
}

export type ActivityKind = 'all' | 'running' | 'other';

export async function activityList(sql: Sql, userId: string, kind: ActivityKind, limit: number, offset: number) {
  const filter = kind === 'running' ? sql`AND sport = ANY(${RUN_SPORTS})` : kind === 'other' ? sql`AND NOT (sport = ANY(${RUN_SPORTS}))` : sql``;
  const [rows, [sum]] = await Promise.all([
    sql<ActivityListRow[]>`
      SELECT activity_id, sport, name, start_time_local, distance_m, duration_s, elevation_gain_m, avg_hr, training_load
      FROM health.synced_activities WHERE user_id = ${userId} ${filter}
      ORDER BY start_time DESC LIMIT ${limit} OFFSET ${offset}`,
    sql<{ n: number; distance_m: number; duration_s: number }[]>`
      SELECT count(*)::int AS n, COALESCE(sum(distance_m), 0)::float8 AS distance_m, COALESCE(sum(duration_s), 0)::float8 AS duration_s
      FROM health.synced_activities WHERE user_id = ${userId} ${filter}`
  ]);
  return { rows, total: sum };
}

export interface RunWeek {
  week: string;
  km: number;
  runs: number;
  seconds: number;
}

/** Kilometres run in each of the last `weeks` weeks, this one last (an empty week is 0). */
export async function runWeeks(sql: Sql, userId: string, weeks = 12): Promise<RunWeek[]> {
  const rows = await sql<{ week: Date; km: number; runs: number; seconds: number }[]>`
    SELECT w::date AS week, COALESCE(sum(a.distance_m), 0)::float8 / 1000 AS km, count(a.activity_id)::int AS runs,
           COALESCE(sum(a.duration_s), 0)::float8 AS seconds
    FROM generate_series(date_trunc('week', current_date) - make_interval(weeks => ${weeks - 1}), date_trunc('week', current_date), interval '1 week') w
    LEFT JOIN health.synced_activities a
      ON a.user_id = ${userId} AND a.sport = ANY(${RUN_SPORTS}) AND date_trunc('week', left(a.start_time_local, 10)::date) = w
    GROUP BY w ORDER BY w`;
  return rows.map((r) => ({ week: r.week instanceof Date ? r.week.toISOString().slice(0, 10) : String(r.week), km: Number(r.km), runs: r.runs, seconds: Number(r.seconds) }));
}
