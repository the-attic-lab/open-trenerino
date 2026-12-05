/**
 * A copy of the database every day and before migrations change it, into BACKUP_DIR (the volume `backups`), the
 * last BACKUPS_KEPT kept. They lie on the same disk as the database: copy them elsewhere too (README, Backup).
 * Without pg_dump (a dev machine) or the folder, nothing is copied and the log says so once.
 */
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

const DIR = process.env.BACKUP_DIR ?? '';
const KEPT = Math.max(1, Number(process.env.BACKUPS_KEPT) || 14);

function pgEnv(url: string) {
  const u = new URL(url);
  return { ...process.env, PGHOST: u.hostname, PGPORT: u.port || '5432', PGUSER: decodeURIComponent(u.username), PGPASSWORD: decodeURIComponent(u.password), PGDATABASE: u.pathname.slice(1) };
}

export async function backup(reason: 'daily' | 'update'): Promise<string | null> {
  if (!DIR || !existsSync(DIR) || !process.env.DATABASE_URL) return null;
  const name = `opentrenerino-${new Date().toISOString().slice(0, 10)}${reason === 'update' ? '-update' : ''}.dump`;
  const tmp = path.join(DIR, `.${name}.part`);
  await new Promise<void>((ok, no) => {
    const p = spawn('pg_dump', ['--format=custom', '--no-owner'], { env: pgEnv(process.env.DATABASE_URL!) });
    p.stdout.pipe(createWriteStream(tmp, { mode: 0o600 }));
    p.on('error', no);
    p.on('exit', (c) => (c === 0 ? ok() : no(new Error(`pg_dump ended with ${c}`))));
  });
  renameSync(tmp, path.join(DIR, name));
  const all = readdirSync(DIR).filter((f) => /^opentrenerino-\d{4}-\d{2}-\d{2}(-update)?\.dump$/.test(f)).sort();
  for (const f of all.slice(0, Math.max(0, all.length - KEPT))) rmSync(path.join(DIR, f));
  return name;
}

/** Once a day, an hour after the start and then every 24 hours. */
export function scheduleBackups(): void {
  const once = () =>
    backup('daily').then(
      (n) => n && console.log(`[backup] ${n}`),
      (e) => console.error(`[backup] failed: ${e instanceof Error ? e.message : e}`)
    );
  setTimeout(() => {
    once();
    setInterval(once, 24 * 3600_000).unref();
  }, 3600_000).unref();
}
