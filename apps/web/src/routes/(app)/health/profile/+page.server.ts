import { actionsWithCtx, withCtx } from '#lib/server/ctx.ts';
import { fail, type ExtensionContext} from '#lib/kit/index.ts';
import { garminProfile, profileWrites, queueProfileChange, queueProfileRefresh } from '#lib/health/profile.server.ts';
import { changeProblems, formNumber, HR_FLOORS, POWER_FLOORS, settingsDiff, type ProfileChange } from '#lib/health/profile.ts';

/** Fetched again when the page opens and the copy is older than this. */
const FRESH_MS = 15 * 60_000;

export const load = withCtx(async (_event, ctx) => {
  const p = ctx.userId;
  return ctx.db(async (sql) => {
    const [profile, writes, [account]] = await Promise.all([
      garminProfile(sql, p),
      profileWrites(sql, p),
      sql`SELECT status FROM health.connected_accounts WHERE user_id = ${p} AND source = 'garmin'`
    ]);
    const connected = account?.status === 'connected';
    const stale = !profile?.fetched_at || Date.now() - Date.parse(profile.fetched_at) > FRESH_MS;
    if (connected && stale && !writes.some((w) => w.state === 'queued' || w.state === 'running')) await queueProfileRefresh(sql, p, 'app');
    return { profile, writes, connected, account: account ? String(account.status) : null };
  });
});

/** Every write the form asked for, after the same check the tool makes. */
async function save(ctx: ExtensionContext, change: ProfileChange) {
  const problems = changeProblems(change);
  if (problems.length) return fail(400, { error: problems.map((p) => ctx.t(p)).join(' · ') });
  const ids = await ctx.db((sql) => queueProfileChange(sql, ctx.userId, change, 'app'));
  return { queued: ids.length };
}

const floorsFrom = (f: FormData, n: number): number[] | undefined => {
  const v = Array.from({ length: n }, (_, i) => formNumber(f.get(`z${i + 1}`)));
  return v.every((x) => x === undefined) ? undefined : (v.map((x) => (x === undefined ? NaN : x)) as number[]);
};
const sportFrom = (f: FormData) => String(f.get('sport') ?? 'DEFAULT').toUpperCase().replace(/[^A-Z_]/g, '').slice(0, 30) || 'DEFAULT';

export const actions = actionsWithCtx({
  refresh: async (_event, ctx) => {
    await ctx.db((sql) => queueProfileRefresh(sql, ctx.userId, 'app'));
    return { refreshing: true };
  },
  body: async ({ request }, ctx) => {
    const f = await request.formData();
    const now = await ctx.db((sql) => garminProfile(sql, ctx.userId));
    const weight = formNumber(f.get('weight_kg'));
    const settings = settingsDiff(now, {
      height_cm: formNumber(f.get('height_cm')),
      birth_date: String(f.get('birth_date') ?? '') || undefined,
      gender: String(f.get('gender') ?? '') || undefined,
      lactate_threshold_hr: formNumber(f.get('lactate_threshold_hr')),
      sleep_time: String(f.get('sleep_time') ?? '') || undefined,
      wake_time: String(f.get('wake_time') ?? '') || undefined
    });
    const change: ProfileChange = { settings, ...(weight !== undefined && weight !== now?.weight_kg ? { weight_kg: weight } : {}) };
    if (change.weight_kg === undefined && !Object.keys(settings).length) return { queued: 0 };
    return save(ctx, change);
  },
  hr: async ({ request }, ctx) => {
    const f = await request.formData();
    const z = {
      sport: sportFrom(f),
      method: String(f.get('method') ?? '') || undefined,
      max_hr: formNumber(f.get('max_hr')),
      resting_hr: formNumber(f.get('resting_hr')),
      lactate_threshold_hr: formNumber(f.get('lactate_threshold_hr')),
      floors: floorsFrom(f, HR_FLOORS)
    };
    return save(ctx, { hr_zones: [Object.fromEntries(Object.entries(z).filter(([, v]) => v !== undefined)) as never] });
  },
  power: async ({ request }, ctx) => {
    const f = await request.formData();
    const z = { sport: sportFrom(f), ftp: formNumber(f.get('ftp')), floors: floorsFrom(f, POWER_FLOORS) };
    return save(ctx, { power_zones: [Object.fromEntries(Object.entries(z).filter(([, v]) => v !== undefined)) as never] });
  }
});
