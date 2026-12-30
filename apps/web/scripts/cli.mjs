#!/usr/bin/env node
/**
 * Administration of the server, inside the app's container: `docker compose exec app opentrenerino <command>`.
 * Plain Node with the database client of the app; pg_dump and psql come with the image.
 */
import { spawn } from 'node:child_process';
import { randomBytes, scryptSync } from 'node:crypto';
import { readdirSync } from 'node:fs';
import postgres from 'postgres';

const [cmd, ...args] = process.argv.slice(2);
const url = process.env.DATABASE_URL ?? '';
const HELP = `opentrenerino <command>

  version                 the version and commit of this image
  users                   the accounts: e-mail, name, role, whether access is withdrawn
  password <e-mail>       a new random password for an account (printed once); its sessions end
  admin <e-mail> [--off]  make an account an administrator (System settings, Household), or no longer one
  backup                  a copy of the whole database to standard output: ... backup > opentrenerino.dump
  backups                 the daily copies kept in the volume
  restore [name] --yes    replaces the database with a copy from standard input, or with a kept one
`;

function pgEnv() {
  const u = new URL(url);
  return { ...process.env, PGHOST: u.hostname, PGPORT: u.port || '5432', PGUSER: decodeURIComponent(u.username), PGPASSWORD: decodeURIComponent(u.password), PGDATABASE: u.pathname.slice(1) };
}
/** @param {string} bin @param {string[]} a @param {object} [opts] @returns {Promise<void>} */
const run = (bin, a, opts = {}) =>
  new Promise((ok, no) => spawn(bin, a, { env: pgEnv(), stdio: 'inherit', ...opts }).on('exit', (c) => (c === 0 ? ok(undefined) : no(new Error(`${bin} ended with ${c}`)))));

async function main() {
  if (!cmd || cmd === 'help') return process.stdout.write(HELP);
  if (cmd === 'version') return console.log(`${process.env.npm_package_version ?? '0.1.0'} ${process.env.OPENTRENERINO_COMMIT ?? ''}`.trim());
  if (cmd === 'backup') return run('pg_dump', ['--format=custom', '--no-owner']);
  if (cmd === 'backups') {
    for (const f of readdirSync(process.env.BACKUP_DIR ?? '/backups').filter((x) => x.endsWith('.dump')).sort()) console.log(f);
    return;
  }
  if (cmd === 'restore') {
    if (!args.includes('--yes')) throw new Error('restore replaces all data: add --yes (stop the app first: docker compose stop app)');
    const name = args.find((a) => a !== '--yes');
    const from = name ? [`${process.env.BACKUP_DIR ?? '/backups'}/${name.replace(/[^\w.-]/g, '')}`] : [];
    return run('pg_restore', ['--clean', '--if-exists', '--no-owner', '--dbname', pgEnv().PGDATABASE, ...from]);
  }
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    if (cmd === 'users') {
      for (const u of await sql`SELECT email, name, role, disabled_at FROM app.users ORDER BY created_at`)
        console.log(`${u.email}\t${u.name}\t${u.role}${u.disabled_at ? '\taccess withdrawn' : ''}`);
      return;
    }
    if (cmd === 'password') {
      const email = args[0] ?? '';
      const pass = randomBytes(12).toString('base64url');
      const salt = randomBytes(16);
      const hash = `scrypt:${salt.toString('hex')}:${scryptSync(pass, salt, 64).toString('hex')}`;
      const [u] = await sql`UPDATE app.users SET password_hash = ${hash} WHERE lower(email) = lower(${email}) RETURNING id`;
      if (!u) throw new Error(`no account with the e-mail ${email}`);
      await sql`DELETE FROM app.sessions WHERE user_id = ${u.id}`;
      console.log(`New password: ${pass}\nSign in with it and change it in Settings.`);
      return;
    }
    if (cmd === 'admin') {
      const email = args.find((a) => a !== '--off') ?? '';
      const role = args.includes('--off') ? 'member' : 'admin';
      if (role === 'member') {
        const [{ n }] = await sql`SELECT count(*)::int AS n FROM app.users WHERE role = 'admin' AND disabled_at IS NULL AND lower(email) <> lower(${email})`;
        if (!n) throw new Error('that is the last administrator: make another one first');
      }
      const [u] = await sql`UPDATE app.users SET role = ${role} WHERE lower(email) = lower(${email}) RETURNING email`;
      if (!u) throw new Error(`no account with the e-mail ${email}`);
      console.log(role === 'admin' ? `${u.email} is an administrator.` : `${u.email} is no longer an administrator.`);
      return;
    }
    throw new Error(`unknown command ${cmd}\n\n${HELP}`);
  } finally {
    await sql.end();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
