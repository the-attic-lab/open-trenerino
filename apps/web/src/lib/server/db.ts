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
