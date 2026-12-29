/** The Postgres client of the app. One role owns every schema (app, training, health). */
import postgres from 'postgres';

let client: postgres.Sql | null = null;

export function db(): postgres.Sql {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    // The session time zone is the app's (TZ): current_date and date_trunc then mean the household's day.
    client = postgres(url, { max: 8, idle_timeout: 30, onnotice: () => {}, connection: { TimeZone: process.env.TZ || 'UTC' } });
  }
  return client;
}

/** The database is starting, restarting or out of reach for a moment: worth another try, not a crash. */
export function dbStarting(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === 'string' && STARTING.has(code);
}
// 57P03: not yet accepting connections; 57P01: shut down by the administrator (a restart).
const STARTING = new Set(['57P03', '57P01', 'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', 'CONNECTION_ENDED', 'CONNECTION_DESTROYED']);

/** fn, tried again every half second for up to `ms` while the database is starting. */
export async function whileStarting<T>(fn: () => Promise<T>, ms = 10_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    try {
      return await fn();
    } catch (e) {
      if (!dbStarting(e) || Date.now() > end) throw e;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}
