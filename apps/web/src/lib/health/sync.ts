/** Turns the sync bookkeeping into the Garmin card of the settings panel. Pure, so it is unit-tested. */
import type { SourceStatus, SourceSync, Translate } from '#lib/kit/index.ts';
import { EN } from '#lib/kit/index.ts';

export interface SyncOverview {
  account: { status: string; connectedAt: string | null } | null;
  run: {
    kind: string;
    status: string;
    startedAt: string;
    finishedAt: string | null;
    error: string | null;
    progress: number | null;
    phase: string | null;
    heartbeatAt: string | null;
    since: string | null;
  } | null;
  lastOkAt: string | null;
  /** The oldest request not finished yet; started = garmin-sync is on it. */
  pending: { kind: string; since: string | null; started: boolean; requestedAt: string } | null;
  /** Last tick of the garmin-sync loop (connected_accounts.checked_at); null = it never ticked. */
  serviceAt: string | null;
  nextRunAt: string | null;
  /** How far back the daily metrics have been fetched (backfill frontier). */
  historyTo: string | null;
  /** The history fetch reached a year with nothing before the oldest data: Garmin has nothing older. */
  historyEnded: boolean;
  /** Days with any data, month by month (YYYY-MM), oldest first. */
  months: { month: string; days: number }[];
  firstDay: string | null;
  days: number;
  activities: number;
  firstActivity: string | null;
}

/** "Fetch the whole history" asks back to this day; the fetch stops at a year with nothing. */
export const WHOLE = '2000-01-01';

/** A running pass that has not reported for this long was cut off. */
export const STALE_MS = 15 * 60_000;
/** The loop picks requests up within seconds: one waiting this long next to a silent loop will not start. */
export const STUCK_MS = 2 * 60_000;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function longDay(d: string, locale?: string): string {
  const [y, m, dd] = d.slice(0, 10).split('-').map(Number);
  if (locale && !locale.startsWith('en')) {
    return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  return `${dd} ${MONTHS[m - 1]} ${y}`;
}

function shiftDays(day: string, days: number): string {
  return new Date(Date.parse(`${day.slice(0, 10)}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

function shiftYears(today: string, years: number): string {
  const [y, m, d] = today.split('-').map(Number);
  return `${y - years}-${String(m).padStart(2, '0')}-${String(Math.min(d, 28)).padStart(2, '0')}`;
}

const ERRORS = (t: Translate): Record<string, string> => ({
  token_rejected: t('Garmin no longer accepts the login: sign in again.'),
  rate_limited: t('Garmin asked to slow down; the next pass tries again.'),
  interrupted: t('The sync was cut off (the service restarted); it resumes on the next pass.')
});
export const errorText = (e: string, t: Translate = EN) => ERRORS(t)[e.split(':')[0]] ?? e;

export function isRunning(o: SyncOverview, now: number): boolean {
  const r = o.run;
  if (!r || r.status !== 'running') return false;
  return now - Date.parse(r.heartbeatAt ?? r.startedAt) < STALE_MS;
}

/** A request waits, yet the loop has not ticked lately: it is down or an old one that ignores requests. */
export function isStuck(o: SyncOverview, now: number): boolean {
  const p = o.pending;
  if (!p || p.started || isRunning(o, now) || now - Date.parse(p.requestedAt) < STUCK_MS) return false;
  return !o.serviceAt || now - Date.parse(o.serviceAt) >= STUCK_MS;
}

export const STUCK_TEXT =
  'The sync service is not picking up requests. Restart it: docker compose restart sync.';

/** "Fetch older data" makes sense only before the day the history is already checked back to. */
export function olderLimit(o: SyncOverview, today: string): string {
  return o.historyTo ? shiftDays(o.historyTo, -1) : today;
}

export function describeSync(o: SyncOverview, now: number, t: Translate = EN): SourceSync {
  const day = (d: string) => longDay(d, t.locale);
  const r = o.run;
  const base = { lastAt: o.lastOkAt, nextAt: o.nextRunAt };
  if (isRunning(o, now)) {
    const label = r!.phase ? t(r!.phase) : r!.kind === 'backfill' ? t('Fetching history') : t('Syncing');
    return {
      ...base,
      state: 'running',
      progress: r!.progress,
      label: r!.kind === 'backfill' && r!.since && r!.since > WHOLE ? t('{label} (back to {day})', { label, day: day(r!.since) }) : label
    };
  }
  if (isStuck(o, now)) return { ...base, state: 'failed', error: t(STUCK_TEXT) };
  if (o.pending) {
    return {
      ...base,
      state: 'queued',
      progress: null,
      label:
        o.pending.kind !== 'backfill'
          ? t('Sync starts soon')
          : o.pending.since && o.pending.since > WHOLE
            ? t('History fetch back to {day} starts soon', { day: day(o.pending.since) })
            : t('History fetch (whole history) starts soon')
    };
  }
  if (r && r.status === 'failed') return { ...base, state: 'failed', error: errorText(r.error ?? 'failed', t) };
  if (r && r.status === 'running') return { ...base, state: 'failed', error: errorText('interrupted', t) };
  return { ...base, state: 'idle', label: r?.status === 'partial' ? t('Last pass skipped some data; it retries next time.') : undefined };
}

export function garminSource(o: SyncOverview, today: string, now = Date.now(), t: Translate = EN): SourceStatus {
  const day = (d: string) => longDay(d, t.locale);
  const status = o.account?.status ?? (o.run ? 'connected' : 'disconnected');
  const state = status === 'reconnect' ? 'reconnect' : status === 'connected' ? 'connected' : 'not_connected';
  const src: SourceStatus = { id: 'garmin', name: 'Garmin Connect', state };
  if (state === 'not_connected') {
    src.help = t('Sign in with your Garmin e-mail and password. The password is never stored, only an encrypted login.');
    return src;
  }
  if (state === 'reconnect') {
    src.help = t('Garmin no longer accepts the saved login. Sign in again.');
  }
  if (o.account?.connectedAt) src.account = t('Connected on {day}', { day: day(o.account.connectedAt) });
  const from = [o.firstDay, o.firstActivity].filter((d): d is string => !!d).sort()[0];
  src.facts = [
    { label: t('Data here since'), value: from ? day(from) : t('nothing yet') },
    { label: t('On Garmin since'), value: o.historyEnded && from ? day(from) : t('not checked yet') },
    { label: t('Days with data'), value: o.days.toLocaleString(t.locale) },
    { label: t('Activities'), value: o.activities.toLocaleString(t.locale) }
  ];
  if (o.months.length) src.coverage = o.months;
  const busy = isRunning(o, now) || (!!o.pending && !isStuck(o, now));
  const off = busy || state !== 'connected';
  src.actions = [{ id: 'sync-now', label: t('Sync now'), disabled: off, help: busy ? t('Wait for the current sync to finish.') : undefined }];
  // Until the fetch has found where the Garmin history begins, the whole of it can be asked for.
  if (!o.historyEnded)
    src.actions.push({
      id: 'sync-all',
      label: t('Fetch the whole history'),
      disabled: off,
      help: busy ? undefined : t('Goes back until a year without any data: there your Garmin history begins. Days already here are skipped.')
    });
  return src;
}
