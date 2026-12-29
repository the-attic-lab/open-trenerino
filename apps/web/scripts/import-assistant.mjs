#!/usr/bin/env node
/**
 * Imports the earlier Assistant's training and health data (the lines of scripts/export-assistant.sql) into
 * OpenTrenerino, one account per earlier profile. It only adds: a row that is already there is skipped, so running
 * it again does no harm. docs/import.md has the steps.
 *
 *   node scripts/import-assistant.mjs [--map <profile>=<e-mail> ...] [--dry-run] < assistant-export.ndjson
 *
 * Without --map, a single earlier profile goes to the single account (or to the administrator's).
 */
import postgres from 'postgres';

/** The tables in the order their foreign keys need, and the column that names the person in the export. */
export const TABLES = [
  'training.plans',
  'training.templates',
  'training.library',
  'training.photos',
  'training.sessions',
  'health.synced_metric_days',
  'health.synced_activities',
  'health.synced_activity_streams',
  'health.synced_weight',
  'health.synced_planned_events',
  'health.synced_strava_activities',
  'health.journal_entries',
  'health.sync_state',
  'health.sync_runs',
  'health.pushed_workouts',
  'health.connector_options',
  'health.garmin_profile'
];
const BATCH = 200;
/** A batch also ends at this many bytes of input: activity streams are large rows, and the app and the database run in small containers. */
const BATCH_BYTES = 4_000_000;

/**
 * The lines of a stream, read only as fast as they are used (readline's iterator reads ahead without limit,
 * which fills the memory when the input is a large export).
 * @param {AsyncIterable<Buffer | string>} input
 */
export async function* lines(input) {
  let rest = '';
  for await (const chunk of input) {
    const parts = (rest + chunk.toString()).split('\n');
    rest = parts.pop() ?? '';
    for (const l of parts) yield l.replace(/\r$/, '');
  }
  if (rest) yield rest;
}

/** @param {string[]} argv */
export function parseArgs(argv) {
  /** @type {Record<string, string>} */
  const map = {};
  let dry = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dry-run') dry = true;
    else if (argv[i] === '--map') {
      const [p, e] = String(argv[++i] ?? '').split('=');
      if (!p || !e) throw new Error('--map <profile>=<e-mail>');
      map[p] = e;
    } else throw new Error(`unknown argument ${argv[i]}`);
  }
  return { map, dry };
}

/**
 * One exported row as it goes into the new table: profile_id becomes the account's id, columns the table does not
 * have are left out, JSON values stay JSON, and photo bytes come back from base64.
 * @param {string} table @param {Record<string, unknown>} row @param {string} userId @param {Set<string>} columns
 */
export function mapRow(table, row, userId, columns) {
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    const key = k === 'profile_id' ? 'user_id' : k;
    if (!columns.has(key)) continue;
    out[key] = v;
  }
  out.user_id = userId;
  if (table === 'training.photos' && typeof out.bytes === 'string') out.bytes = Buffer.from(out.bytes, 'base64');
  return out;
}

/** The earlier profile of an exported row: profile_id, or user_id where the export named it so. */
const profileOf = (/** @type {Record<string, unknown>} */ row) => String(row.profile_id ?? row.user_id ?? '');

async function main() {
  const { map, dry } = parseArgs(process.argv.slice(2));
  const sql = postgres(process.env.DATABASE_URL ?? '', { max: 1, onnotice: () => {} });
  try {
    const users = await sql`SELECT id, lower(email) AS email, role FROM app.users WHERE disabled_at IS NULL ORDER BY created_at`;
    if (!users.length) throw new Error('no accounts yet: create them first (sign up, then invite)');
    /** @type {Map<string, Set<string>>} */
    const columns = new Map();
    /** @type {Map<string, Set<string>>} the jsonb columns of each table */
    const jsonCols = new Map();
    /** @type {Map<string, string[]>} */
    const keys = new Map();
    for (const t of TABLES) {
      const [schema, name] = t.split('.');
      const cols = await sql`SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = ${schema} AND table_name = ${name}`;
      columns.set(t, new Set(cols.map((c) => c.column_name)));
      jsonCols.set(t, new Set(cols.filter((c) => c.data_type === 'jsonb').map((c) => c.column_name)));
      const pk = await sql`SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
                           WHERE i.indrelid = ${t}::regclass AND i.indisprimary`;
      keys.set(t, pk.map((r) => r.attname));
    }

    /** @type {{ id: string, name: string }[]} */
    const profiles = [];
    /** @type {Map<string, string>} profile -> user id */
    const owner = new Map();
    const resolve = () => {
      for (const p of profiles) {
        const email = map[p.id]?.toLowerCase();
        const u = email ? users.find((x) => x.email === email) : profiles.length === 1 ? (users.length === 1 ? users[0] : users.find((x) => x.role === 'admin')) : null;
        if (email && !u) throw new Error(`no account with the e-mail ${map[p.id]}`);
        if (u) owner.set(p.id, u.id);
      }
      const left = profiles.filter((p) => !owner.has(p.id)).map((p) => p.id);
      if (left.length) console.error(`not imported (give --map <profile>=<e-mail>): ${left.join(', ')}`);
    };

    let table = '';
    /** @type {Record<string, unknown>[]} */
    let batch = [];
    let bytes = 0;
    /** @type {Record<string, { read: number, added: number }>} */
    const counts = {};
    const flush = async () => {
      if (!batch.length || !TABLES.includes(table)) return (batch = []);
      const cols = Object.keys(batch[0]);
      const rows = batch;
      batch = [];
      bytes = 0;
      counts[table] ??= { read: 0, added: 0 };
      counts[table].read += rows.length;
      if (dry) return;
      const pk = keys.get(table) ?? [];
      const res = await sql`INSERT INTO ${sql(table)} ${sql(rows, cols)} ON CONFLICT ${pk.length ? sql`(${sql(pk)})` : sql``} DO NOTHING RETURNING 1`;
      counts[table].added += res.length;
    };

    for await (const line of lines(process.stdin)) {
      if (!line.trim()) continue;
      let row;
      try {
        row = JSON.parse(line);
      } catch {
        continue; // a psql message, not a row
      }
      if (row && typeof row._table === 'string') {
        await flush();
        if (table === 'core.profiles') resolve();
        table = row._table;
        continue;
      }
      if (table === 'core.profiles') profiles.push({ id: String(row.id), name: String(row.name ?? row.id) });
      else if (table === 'core.extension_kv') {
        const u = owner.get(profileOf(row));
        if (u && row.key === 'goal' && !dry)
          await sql`INSERT INTO app.user_settings (user_id, key, value) VALUES (${u}, 'goal', ${String(row.value)}) ON CONFLICT DO NOTHING`;
      } else if (TABLES.includes(table)) {
        const u = owner.get(profileOf(row));
        if (!u) continue;
        const mapped = mapRow(table, row, u, columns.get(table) ?? new Set());
        for (const c of jsonCols.get(table) ?? []) if (mapped[c] !== undefined && mapped[c] !== null) mapped[c] = sql.json(/** @type {any} */ (mapped[c]));
        if (batch.length && Object.keys(batch[0]).join() !== Object.keys(mapped).join()) await flush();
        batch.push(mapped);
        bytes += line.length;
        if (batch.length >= BATCH || bytes >= BATCH_BYTES) await flush();
      }
    }
    await flush();
    for (const [p, u] of owner) console.log(`${p} -> ${users.find((x) => x.id === u)?.email}`);
    for (const [t, c] of Object.entries(counts)) console.log(`${t}: ${c.read} read, ${dry ? 'dry run' : `${c.added} added`}`);
  } finally {
    await sql.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`)
  main().catch((e) => {
    if (process.env.DEBUG) console.error(e);
    console.error(e.message);
    process.exit(1);
  });
