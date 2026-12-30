/**
 * The year in running, pure so it is unit-tested: best efforts over a distance from an activity's streams,
 * records and personal bests, lifetime firsts, the streak of weeks with a run, and the "in a nutshell" text.
 */
import type { Translate } from '#lib/kit/index.ts';
import { EN } from '#lib/kit/index.ts';

/** The distances of the records, metres, as Strava lists them (and the marathon). */
export const EFFORTS = {
  '400m': 400,
  halfmile: 804.672,
  '1k': 1000,
  mile: 1609.344,
  '2mile': 3218.688,
  '5k': 5000,
  '10k': 10000,
  '15k': 15000,
  '10mile': 16093.44,
  '20k': 20000,
  half: 21097.5,
  marathon: 42195
} as const;
export type EffortKey = keyof typeof EFFORTS;
export type Efforts = Partial<Record<EffortKey, number>>;
/** Version of the computation kept with each run (health.activity_efforts.v). */
export const EFFORTS_V = 2;
/** Faster than this over 400 m is a jump of the GPS, not a runner (2:00 /km and quicker). */
const MAX_SPEED = 8.3;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Speed with the GPS's jumps taken out: a sample far above the median of the half minute around it is that
 * median. A watch that loses the satellites for a moment otherwise makes a 400 m "record" of 1:09.
 */
export function steadySpeed(speed: (number | null)[], window = 10): number[] {
  const v = speed.map((x) => (x != null && x > 0 && x < 15 ? x : 0));
  return v.map((x, i) => {
    const around = v.slice(Math.max(0, i - window), i + window + 1).filter((y) => y > 0 && y <= MAX_SPEED).sort((a, b) => a - b);
    const med = around.length ? around[Math.floor(around.length / 2)] : 0;
    return x > MAX_SPEED || (med > 0 && x > med * 1.35) ? med : x;
  });
}

/** A run as the year reads it. */
export interface Run {
  id: string;
  /** Local day, YYYY-MM-DD. */
  day: string;
  distanceM: number;
  seconds: number;
  efforts: Efforts;
}

/**
 * The fastest time over each record distance inside one run: a sliding window over the distance covered by time.
 * The distance comes from a `distance` stream when there is one, else from the steadied speed over time, scaled to
 * the activity's own distance (a watch's speed and its total rarely agree to the metre). A stretch faster than
 * MAX_SPEED on average is left out.
 */
export function bestEfforts(streams: Record<string, unknown> | null, distanceM: number | null): Efforts {
  const out: Efforts = {};
  if (!streams || !Array.isArray(streams.time)) return out;
  const time = streams.time.map(num);
  const n = time.length;
  if (n < 2) return out;
  const dist: number[] = new Array(n).fill(0);
  if (Array.isArray(streams.distance) && streams.distance.some((v) => num(v) !== null)) {
    let last = 0;
    for (let i = 0; i < n; i++) dist[i] = last = Math.max(last, num(streams.distance[i]) ?? last);
  } else if (Array.isArray(streams.speed)) {
    const sp = steadySpeed(streams.speed.map(num));
    for (let i = 1; i < n; i++) {
      const dt = (time[i] ?? 0) - (time[i - 1] ?? 0);
      const v = sp[i] || sp[i - 1] || 0;
      dist[i] = dist[i - 1] + (dt > 0 && dt < 60 ? v * dt : 0);
    }
    if (distanceM && dist[n - 1] > 0) {
      const k = distanceM / dist[n - 1];
      if (k > 0.8 && k < 1.25) for (let i = 0; i < n; i++) dist[i] *= k;
    }
  } else return out;
  for (const [key, d] of Object.entries(EFFORTS) as [EffortKey, number][]) {
    if (dist[n - 1] < d) continue;
    let best = Infinity;
    let i = 0;
    for (let j = 1; j < n; j++) {
      while (i + 1 < j && dist[j] - dist[i + 1] >= d) i++;
      const covered = dist[j] - dist[i];
      if (covered >= d && time[j] != null && time[i] != null) best = Math.min(best, ((time[j]! - time[i]!) * d) / covered);
    }
    if (Number.isFinite(best) && best > 0 && d / best <= MAX_SPEED) out[key] = Math.round(best);
  }
  return out;
}

/** Garmin's own fastest splits in an activity's summary, where a run has no streams. */
export function effortsFromRaw(raw: Record<string, unknown> | null): Efforts {
  const out: Efforts = {};
  const r = raw ?? {};
  const pick = (k: string) => num(r[k]);
  const f5 = pick('fastestSplit_5000');
  const f10 = pick('fastestSplit_10000');
  const fh = pick('fastestSplit_21098') ?? pick('fastestSplit_21097');
  const f1 = pick('fastestSplit_1000');
  const fm = pick('fastestSplit_1609');
  if (f1) out['1k'] = Math.round(f1);
  if (fm) out.mile = Math.round(fm);
  if (f5) out['5k'] = Math.round(f5);
  if (f10) out['10k'] = Math.round(f10);
  if (fh) out.half = Math.round(fh);
  return out;
}

/** "47:18" or "1:46:05". */
export function clock(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** ISO week of a day, as "2026-W07". */
export function isoWeek(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3);
  const y = d.getUTCFullYear();
  const w = Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 86_400_000 + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

/** The longest run of consecutive ISO weeks with a run, among the given days. */
export function longestStreak(days: string[]): number {
  const weeks = [...new Set(days.map(isoWeek))].sort();
  const monday = (w: string) => {
    const [y, n] = w.split('-W').map(Number);
    const jan4 = new Date(Date.UTC(y, 0, 4));
    return jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 86_400_000 + (n - 1) * 7 * 86_400_000;
  };
  let best = 0;
  let cur = 0;
  let prev = -Infinity;
  for (const w of weeks) {
    const m = monday(w);
    cur = m - prev === 7 * 86_400_000 ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = m;
  }
  return best;
}

/** The 52 weeks of a year (week 53 joins 52), true where there was a run. */
export function weekGrid(year: number, days: string[]): boolean[] {
  const grid = new Array(52).fill(false);
  for (const d of days) {
    const w = isoWeek(d);
    if (Number(w.slice(0, 4)) !== year) continue;
    grid[Math.min(52, Number(w.slice(6))) - 1] = true;
  }
  return grid;
}

export type FirstKind = 'run10' | 'half' | 'run30' | 'marathon' | 'sub5';
export const FIRST_LABELS: Record<FirstKind, string> = {
  run10: 'First 10 km',
  half: 'First half marathon',
  run30: 'First 30 km',
  marathon: 'First marathon',
  sub5: 'First run under 5:00 /km'
};

/** Lifetime firsts (runs sorted any way) that fall in the year: at most three, oldest first. */
export function firstsIn(year: number, runs: Run[]): { kind: FirstKind; day: string }[] {
  const sorted = [...runs].sort((a, b) => a.day.localeCompare(b.day));
  const tests: [FirstKind, (r: Run) => boolean][] = [
    ['run10', (r) => r.distanceM >= 10000],
    ['half', (r) => r.distanceM >= 21097],
    ['run30', (r) => r.distanceM >= 30000],
    ['marathon', (r) => r.distanceM >= 42195],
    ['sub5', (r) => r.distanceM >= 3000 && r.seconds > 0 && (r.seconds / r.distanceM) * 1000 < 300]
  ];
  const out: { kind: FirstKind; day: string }[] = [];
  for (const [kind, ok] of tests) {
    const first = sorted.find(ok);
    if (first && first.day.startsWith(String(year))) out.push({ kind, day: first.day });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day)).slice(0, 3);
}

/** How a record distance reads. */
export const EFFORT_LABELS: Record<EffortKey, string> = {
  '400m': '400 m',
  halfmile: '1/2 mile',
  '1k': '1 km',
  mile: '1 mile',
  '2mile': '2 miles',
  '5k': '5 km',
  '10k': '10 km',
  '15k': '15 km',
  '10mile': '10 miles',
  '20k': '20 km',
  half: 'Half marathon',
  marathon: 'Marathon'
};

export interface YearRecord {
  key: EffortKey | 'longest';
  /** Seconds for an effort, metres for the longest run; null = no run that long. */
  value: number | null;
  /** Better than every earlier year (and there was an earlier year). */
  pb: boolean;
  /** The run it was in. */
  activityId?: string;
}

/** The year's best 5 km, 10 km and half marathon, and its longest run. */
export function recordsOf(year: number, runs: Run[]): YearRecord[] {
  const inYear = runs.filter((r) => r.day.startsWith(String(year)));
  const before = runs.filter((r) => r.day < `${year}`);
  const best = (list: Run[], k: EffortKey) => Math.min(...list.map((r) => r.efforts[k] ?? Infinity));
  const out: YearRecord[] = (Object.keys(EFFORTS) as EffortKey[]).map((k) => {
    const v = best(inYear, k);
    const earlier = best(before, k);
    const run = Number.isFinite(v) ? inYear.find((r) => r.efforts[k] === v) : undefined;
    return { key: k, value: Number.isFinite(v) ? v : null, pb: Number.isFinite(v) && before.length > 0 && v < earlier, ...(run ? { activityId: run.id } : {}) };
  });
  const longestRun = inYear.reduce<Run | null>((a, r) => (!a || r.distanceM > a.distanceM ? r : a), null);
  out.push({ key: 'longest', value: longestRun?.distanceM || null, pb: false, ...(longestRun ? { activityId: longestRun.id } : {}) });
  return out;
}

/** "1 284,6" in the app's language. */
export const km = (m: number, locale: string, digits = 1) => (m / 1000).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** A day as "14 września" / "14 September". */
export function dayLong(day: string, locale: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export interface NutshellInput {
  year: number;
  distanceM: number;
  runs: number;
  /** Percent against the year before, when it had runs. */
  change: number | null;
  records: YearRecord[];
  firsts: { kind: FirstKind; day: string }[];
  streak: number;
}

/** Plain text to paste under a run on Strava: no emoji, no line without data. */
export function nutshell(x: NutshellInput, t: Translate = EN): string {
  const lines = [t('{year} in a nutshell', { year: x.year })];
  if (x.runs) {
    let l = t.n(x.runs, '{km} km in {n} run', '{km} km in {n} runs', { km: km(x.distanceM, t.locale) });
    if (x.change != null) l += ` (${t('{sign}{n}% on {year}', { sign: x.change >= 0 ? '+' : '−', n: Math.abs(x.change), year: x.year - 1 })})`;
    lines.push(l);
  }
  const NUT: EffortKey[] = ['5k', '10k', 'half', 'marathon'];
  const pbs = x.records.filter((r) => r.pb && r.value != null && NUT.includes(r.key as EffortKey)).map((r) => `${t(EFFORT_LABELS[r.key as EffortKey])} ${clock(r.value!)}`);
  if (pbs.length) lines.push(`${t('Personal bests:')} ${pbs.join(', ')}`);
  if (x.firsts.length) lines.push(`${t('New:')} ${x.firsts.slice(0, 2).map((f) => t(FIRST_LABELS[f.kind]).toLocaleLowerCase(t.locale)).join(', ')}`);
  const longest = x.records.find((r) => r.key === 'longest')?.value;
  if (longest) lines.push(`${t('Longest run:')} ${km(longest, t.locale)} km`);
  if (x.streak > 1) lines.push(t.n(x.streak, '{n} week in a row with a run', '{n} weeks in a row with a run'));
  return lines.join('\n');
}

/** The kinds of training a year can be looked at by. */
export const CATEGORIES = ['all', 'running', 'cycling', 'swimming', 'walking', 'strength', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABELS: Record<Category, string> = {
  all: 'Everything',
  running: 'Running',
  cycling: 'Cycling',
  swimming: 'Swimming',
  walking: 'Walking',
  strength: 'Strength',
  other: 'Other'
};
/** Kinds whose big number is the distance (the others count time and workouts). */
export const BY_DISTANCE: Category[] = ['running', 'cycling', 'swimming', 'walking'];

/** The kind of a Garmin or Strava sport. */
export function categoryOf(sport: string): Category {
  const s = sport.toLowerCase();
  if (/run/.test(s)) return 'running';
  if (/cycl|bik|ride/.test(s)) return 'cycling';
  if (/swim/.test(s)) return 'swimming';
  if (/walk|hik/.test(s)) return 'walking';
  if (/strength|weight|gym/.test(s)) return 'strength';
  return 'other';
}

/** One activity or workout, light. */
export interface Entry {
  id: string;
  day: string;
  category: Category;
  distanceM: number;
  seconds: number;
  elevationM: number;
  href: string;
}

const MONDAY = (week: string) => {
  const [y, n] = week.split('-W').map(Number);
  const jan4 = Date.UTC(y, 0, 4);
  const dow = (new Date(jan4).getUTCDay() + 6) % 7;
  return jan4 - dow * 86_400_000 + (n - 1) * 7 * 86_400_000;
};
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The longest run of consecutive ISO weeks with an entry, with its first Monday and last Sunday. */
export function streakOf(days: string[]): { weeks: number; from: string | null; to: string | null } {
  const weeks = [...new Set(days.map(isoWeek))].sort();
  let best = { weeks: 0, from: null as string | null, to: null as string | null };
  let start = 0;
  for (let i = 0; i < weeks.length; i++) {
    if (i > 0 && MONDAY(weeks[i]) - MONDAY(weeks[i - 1]) !== 7 * 86_400_000) start = i;
    const len = i - start + 1;
    if (len > best.weeks) best = { weeks: len, from: isoDay(MONDAY(weeks[start])), to: isoDay(MONDAY(weeks[i]) + 6 * 86_400_000) };
  }
  return best;
}

export interface Totals {
  count: number;
  distanceM: number;
  seconds: number;
  elevationM: number;
}
const sum = (list: Entry[]): Totals => ({
  count: list.length,
  distanceM: list.reduce((a, e) => a + e.distanceM, 0),
  seconds: list.reduce((a, e) => a + e.seconds, 0),
  elevationM: list.reduce((a, e) => a + e.elevationM, 0)
});

/** The year of one kind: totals, months, weeks, days, the streak. */
export function yearView(entries: Entry[], year: number, category: Category) {
  const of = (y: number) => entries.filter((e) => e.day.startsWith(String(y)) && (category === 'all' || e.category === category));
  const list = of(year);
  const prev = of(year - 1);
  const months = Array.from({ length: 12 }, () => ({ distanceM: 0, seconds: 0, elevationM: 0, count: 0 }));
  const prevMonths = Array.from({ length: 12 }, () => ({ distanceM: 0, seconds: 0 }));
  for (const e of list) {
    const m = months[Number(e.day.slice(5, 7)) - 1];
    m.distanceM += e.distanceM;
    m.seconds += e.seconds;
    m.elevationM += e.elevationM;
    m.count++;
  }
  for (const e of prev) {
    const m = prevMonths[Number(e.day.slice(5, 7)) - 1];
    m.distanceM += e.distanceM;
    m.seconds += e.seconds;
  }
  // ISO weeks whose Thursday is in the year: 52 or 53
  const weekKeys: string[] = [];
  for (let d = Date.UTC(year, 0, 1); d <= Date.UTC(year, 11, 31); d += 86_400_000) {
    const w = isoWeek(isoDay(d));
    if (w.startsWith(String(year)) && !weekKeys.includes(w)) weekKeys.push(w);
  }
  const weeks = weekKeys.map((w) => ({ week: w, monday: isoDay(MONDAY(w)), distanceM: 0, seconds: 0, elevationM: 0 }));
  const byWeek = new Map(weeks.map((w) => [w.week, w]));
  for (const e of list) {
    const w = byWeek.get(isoWeek(e.day));
    if (w) {
      w.distanceM += e.distanceM;
      w.seconds += e.seconds;
      w.elevationM += e.elevationM;
    }
  }
  // minutes a day, for the grid of days
  const days: Record<string, number> = {};
  for (const e of list) days[e.day] = (days[e.day] ?? 0) + Math.round(e.seconds / 60);
  const totals = sum(list);
  const prevTotals = sum(prev);
  return { totals, prevTotals, months, prevMonths: prev.length ? prevMonths : null, weeks, days, streak: streakOf(list.map((e) => e.day)) };
}

/** Which kinds the year has, with how many entries (Everything first). */
export function categoriesIn(entries: Entry[], year: number): { category: Category; count: number }[] {
  const n = new Map<Category, number>();
  for (const e of entries) if (e.day.startsWith(String(year))) n.set(e.category, (n.get(e.category) ?? 0) + 1);
  const total = [...n.values()].reduce((a, b) => a + b, 0);
  return [{ category: 'all' as Category, count: total }, ...CATEGORIES.filter((c) => c !== 'all' && n.get(c)).map((c) => ({ category: c, count: n.get(c)! }))];
}
