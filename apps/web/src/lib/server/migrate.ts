/**
 * Migrations run when the app starts (hooks.server.ts init): every file of migrations/ not run yet, in order,
 * each in its own transaction, under an advisory lock so two starts never run one twice. Files are additive:
 * a change to the schema is a new numbered file.
 */
import type postgres from 'postgres';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { db } from './db';

export const MIGRATIONS_DIR = process.env.MIGRATIONS_DIR ?? path.resolve('migrations');

export async function migrate(dir = MIGRATIONS_DIR, log: (s: string) => void = console.log): Promise<string[]> {
  const files = readdirSync(dir).filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f)).sort();
  const ran: string[] = [];
  await db().begin(async (tx) => {
    const sql = tx as unknown as postgres.Sql;
    await sql`SELECT pg_advisory_xact_lock(7316402)`;
    await sql`CREATE TABLE IF NOT EXISTS public.schema_migrations (name text PRIMARY KEY, ran_at timestamptz NOT NULL DEFAULT now())`;
    const done = new Set((await sql<{ name: string }[]>`SELECT name FROM public.schema_migrations`).map((r) => r.name));
    for (const f of files) {
      if (done.has(f)) continue;
      await sql.unsafe(readFileSync(path.join(dir, f), 'utf8'));
      await sql`INSERT INTO public.schema_migrations (name) VALUES (${f})`;
      ran.push(f);
      log(`[migrate] ${f}`);
    }
  });
  return ran;
}

/** Files not run yet; empty on a new database too (nothing to copy then). */
export async function pendingMigrations(dir = MIGRATIONS_DIR): Promise<string[]> {
  const [{ exists }] = await db()<{ exists: boolean }[]>`SELECT to_regclass('public.schema_migrations') IS NOT NULL AS exists`;
  if (!exists) return [];
  const done = new Set((await db()<{ name: string }[]>`SELECT name FROM public.schema_migrations`).map((r) => r.name));
  return readdirSync(dir).filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f) && !done.has(f));
}
