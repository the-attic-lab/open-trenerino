/**
 * The fastest stretches of every run, worked out in the background (a few runs at a time) and kept in
 * health.activity_efforts, so that the year's pages never wait on the streams. A run gets them again when its
 * streams change (a later sync) or when the computation changes (EFFORTS_V).
 */
import type { Sql } from '#lib/kit/index.ts';
import { db } from '#lib/server/db.ts';
import { RUN_SPORTS } from './tiles';
import { bestEfforts, effortsFromRaw, EFFORTS_V, type Efforts } from './years';

const BATCH = 10;

/** Runs of a person (or of everybody) whose efforts are missing or out of date. */
const pending = (sql: Sql, userId: string | null, limit: number) => sql<{ user_id: string; activity_id: string; distance_m: number | null }[]>`
  SELECT a.user_id, a.activity_id, a.distance_m FROM health.synced_activities a
  LEFT JOIN health.activity_efforts e ON e.user_id = a.user_id AND e.activity_id = a.activity_id
  LEFT JOIN health.synced_activity_streams s ON s.user_id = a.user_id AND s.activity_id = a.activity_id
  WHERE a.sport = ANY(${RUN_SPORTS}) AND a.distance_m > 0 ${userId ? sql`AND a.user_id = ${userId}` : sql``}
    AND (e.v IS NULL OR e.v <> ${EFFORTS_V} OR e.computed_at < s.synced_at)
  LIMIT ${limit}`;

/** How many runs still wait (for the note on the page). */
export async function effortsPending(sql: Sql, userId: string): Promise<number> {
  const [r] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM (${pending(sql, userId, 100000)}) x`;
  return r?.n ?? 0;
}

/** Work out the efforts of up to `max` waiting runs; returns how many were done. */
export async function computeEfforts(sql: Sql, userId: string | null, max = 200): Promise<number> {
  let done = 0;
  while (done < max) {
    const rows = await pending(sql, userId, BATCH);
    if (!rows.length) break;
    for (const r of rows) {
      // one run's streams at a time: they are the large rows
      const [s] = await sql<{ streams: Record<string, unknown> }[]>`
        SELECT streams FROM health.synced_activity_streams WHERE user_id = ${r.user_id} AND activity_id = ${r.activity_id}`;
      let e: Efforts = s ? bestEfforts(s.streams, r.distance_m) : {};
      if (!Object.keys(e).length) {
        const [a] = await sql<{ splits: Record<string, unknown> }[]>`
          SELECT jsonb_build_object('fastestSplit_1000', raw->'fastestSplit_1000', 'fastestSplit_1609', raw->'fastestSplit_1609',
                 'fastestSplit_5000', raw->'fastestSplit_5000', 'fastestSplit_10000', raw->'fastestSplit_10000',
                 'fastestSplit_21098', raw->'fastestSplit_21098') AS splits
          FROM health.synced_activities WHERE user_id = ${r.user_id} AND activity_id = ${r.activity_id}`;
        e = effortsFromRaw(a?.splits ?? null);
      }
      await sql`INSERT INTO health.activity_efforts (user_id, activity_id, v, efforts) VALUES (${r.user_id}, ${r.activity_id}, ${EFFORTS_V}, ${sql.json(e)})
                ON CONFLICT (user_id, activity_id) DO UPDATE SET v = EXCLUDED.v, efforts = EXCLUDED.efforts, computed_at = now()`;
      done++;
    }
  }
  return done;
}

let running = false;
/** The background job: every few minutes, everybody's new and changed runs (after a sync or an import). */
export function scheduleEfforts(everyMs = 3 * 60_000): void {
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      while ((await computeEfforts(db() as unknown as Sql, null, 50)) > 0) await new Promise((r) => setTimeout(r, 200));
    } catch (e) {
      console.error(`[efforts] ${e instanceof Error ? e.message : e}`);
    } finally {
      running = false;
    }
  };
  setTimeout(tick, 5_000);
  setInterval(tick, everyMs).unref();
}
