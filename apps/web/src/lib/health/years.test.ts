import { describe, expect, it } from 'vitest';
import { bestEfforts, clock, effortsFromRaw, firstsIn, isoWeek, longestStreak, nutshell, recordsOf, weekGrid, type Run } from './years';

const run = (day: string, km: number, min: number, efforts: Run['efforts'] = {}): Run => ({ id: day, day, distanceM: km * 1000, seconds: min * 60, efforts });

describe('the year in running', () => {
  it('finds the fastest 5 km inside a run from speed over time', () => {
    // 2 km easy at 3 m/s, then 6 km fast at 4 m/s, sampled every 5 s
    const time: number[] = [];
    const speed: number[] = [];
    let t = 0;
    for (let d = 0; d < 2000; d += 15) (time.push(t), speed.push(3), (t += 5));
    for (let d = 0; d < 6000; d += 20) (time.push(t), speed.push(4), (t += 5));
    const e = bestEfforts({ time, speed }, 8000);
    expect(e['5k']).toBeGreaterThanOrEqual(1245);
    expect(e['5k']).toBeLessThanOrEqual(1260);
    expect(e['10k']).toBeUndefined();
  });
  it('does not make a record of a jump of the GPS', () => {
    // 10 min at 3 m/s with 20 s at 12 m/s in the middle: no 400 m in 0:33
    const time = Array.from({ length: 600 }, (_, i) => i);
    const speed = time.map((i) => (i > 300 && i < 320 ? 12 : 3));
    const e = bestEfforts({ time, speed }, null);
    expect(e['400m']).toBeGreaterThanOrEqual(130);
  });
  it('takes Garmin fastest splits when there is no stream', () => {
    expect(effortsFromRaw({ fastestSplit_5000: 1361.4, fastestSplit_10000: 2838 })).toEqual({ '5k': 1361, '10k': 2838 });
    expect(bestEfforts(null, 5000)).toEqual({});
  });
  it('writes times as a clock', () => {
    expect(clock(2838)).toBe('47:18');
    expect(clock(6365)).toBe('1:46:05');
  });
  it('counts ISO weeks across the new year', () => {
    expect(isoWeek('2026-01-01')).toBe('2026-W01');
    expect(isoWeek('2027-01-01')).toBe('2026-W53');
    expect(longestStreak(['2026-01-05', '2026-01-14', '2026-01-19', '2026-02-09'])).toBe(3);
    expect(weekGrid(2026, ['2026-01-05', '2026-12-31']).filter(Boolean).length).toBe(2);
  });
  it('marks a personal best only after an earlier year, and finds lifetime firsts', () => {
    const runs = [run('2025-05-01', 10, 55, { '5k': 1500, '10k': 3300 }), run('2026-04-01', 10, 50, { '5k': 1400, '10k': 3000 }), run('2026-09-14', 21.2, 110, { '5k': 1550, '10k': 3150, half: 6600 })];
    const r = recordsOf(2026, runs).filter((x) => x.value != null);
    expect(r.map((x) => [x.key, x.value, x.pb, x.activityId])).toEqual([
      ['5k', 1400, true, '2026-04-01'],
      ['10k', 3000, true, '2026-04-01'],
      ['half', 6600, true, '2026-09-14'],
      ['longest', 21200, false, '2026-09-14']
    ]);
    expect(recordsOf(2025, runs).every((x) => !x.pb)).toBe(true);
    expect(firstsIn(2026, runs).map((f) => f.kind)).toEqual(['half']);
    expect(firstsIn(2025, runs).map((f) => f.kind)).toEqual(['run10']);
  });
  it('says the year in a few lines to paste, leaving out what it has no data for', () => {
    const text = nutshell({ year: 2026, distanceM: 1284600, runs: 168, change: 18, records: [{ key: '10k', value: 2838, pb: true }, { key: 'longest', value: 32400, pb: false }], firsts: [{ kind: 'half', day: '2026-09-14' }], streak: 34 });
    expect(text).toBe('2026 in a nutshell\n1,284.6 km in 168 runs (+18% on 2025)\nPersonal bests: 10 km 47:18\nNew: first half marathon\nLongest run: 32.4 km\n34 weeks in a row with a run');
    expect(nutshell({ year: 2024, distanceM: 0, runs: 0, change: null, records: [], firsts: [], streak: 0 })).toBe('2024 in a nutshell');
  });
});
