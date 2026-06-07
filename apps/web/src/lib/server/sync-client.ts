/**
 * The sync service (apps/sync) on the stack's internal network: the sign-ins to Garmin, Strava and Withings go
 * through it, so passwords and client secrets never touch the database. It writes its token to app.internal.
 */
import { db } from './db';

const base = () => (process.env.SYNC_URL ?? 'http://sync:8081').replace(/\/$/, '');

export class SyncUnavailable extends Error {}

export async function syncCall<T = Record<string, unknown>>(path: string, body: Record<string, unknown>): Promise<T> {
  const [row] = await db()<{ value: string }[]>`SELECT value FROM app.internal WHERE key = 'sync_token'`;
  if (!row) throw new SyncUnavailable('the sync service has not started yet');
  let res: Response;
  try {
    res = await fetch(base() + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-sync-token': row.value },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000)
    });
  } catch {
    throw new SyncUnavailable('the sync service does not answer');
  }
  if (!res.ok) throw new SyncUnavailable(`the sync service answered ${res.status}`);
  return (await res.json()) as T;
}
