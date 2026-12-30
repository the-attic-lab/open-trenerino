/** The overrides of the links between workouts and Garmin entries, always of one person. */
import type { Sql } from '#lib/kit/index.ts';
import { pairKey, type Overrides } from './links';

export async function overridesOf(sql: Sql, userId: string): Promise<Overrides> {
  const rows = await sql<{ session_id: string; other_id: string; joined: boolean }[]>`
    SELECT session_id, other_id, joined FROM training.session_links WHERE user_id = ${userId}`;
  return new Map(rows.map((r) => [pairKey(r.session_id, r.other_id), r.joined]));
}

/** Join (true), keep apart (false) or leave to the app (null) a workout and a Garmin entry ("a:…" or "p:…"). */
export async function setLink(sql: Sql, userId: string, sessionId: string, otherId: string, joined: boolean | null): Promise<boolean> {
  if (!/^[ap]:.{1,80}$/.test(otherId)) return false;
  const [s] = await sql`SELECT 1 FROM training.sessions WHERE user_id = ${userId} AND id = ${sessionId}`;
  if (!s) return false;
  if (joined === null) await sql`DELETE FROM training.session_links WHERE user_id = ${userId} AND session_id = ${sessionId} AND other_id = ${otherId}`;
  else
    await sql`INSERT INTO training.session_links (user_id, session_id, other_id, joined) VALUES (${userId}, ${sessionId}, ${otherId}, ${joined})
              ON CONFLICT (user_id, session_id, other_id) DO UPDATE SET joined = EXCLUDED.joined, updated_at = now()`;
  return true;
}
