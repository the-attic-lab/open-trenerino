import { describe, expect, it } from 'vitest';
import { groupsOf, pairKey, similarity, type Facts } from './links';

const f = (id: string, kind: Facts['kind'], title: string, family: string | null, distanceM: number | null = null, day = '2026-12-29', activityRef?: string): Facts => ({ id, kind, day, title, family, distanceM, activityRef });

describe('one workout, one card', () => {
  it('joins the plan, the Garmin calendar and the activity of the same workout', () => {
    const g = groupsOf([
      f('s1', 'session', 'Akcent podprogowy 3x12 min', 'running'),
      f('p:1', 'planned', 'Akcent podprogowy 3x12 min', 'running'),
      f('a:1', 'activity', 'Cracow - Akcent podprogowy 3x12 min', 'running', 12400)
    ]);
    expect(g.map((x) => x.sort())).toEqual([['a:1', 'p:1', 's1']]);
  });
  it('joins the same easy run planned twice, and the gym with the treadmill under two names', () => {
    expect(groupsOf([f('s2', 'session', 'Łatwe 8 km', 'running', 8000, '2026-12-31'), f('p:2', 'planned', 'Łatwe 8 km', 'running', 8000, '2026-12-31')])).toHaveLength(1);
    expect(similarity('Siłownia: góra i brzuch + 5 km na bieżni', 'Łatwe 5 km na bieżni + siłownia')).toBeGreaterThanOrEqual(0.6);
    expect(groupsOf([f('s3', 'session', 'Siłownia: góra i brzuch + 5 km na bieżni', 'strength', 5000, '2026-12-30'), f('p:3', 'planned', 'Łatwe 5 km na bieżni + siłownia', 'running', 5000, '2026-12-30')])).toHaveLength(1);
  });
  it('keeps apart what differs, and what a person parted', () => {
    expect(groupsOf([f('s4', 'session', 'Siła A', 'strength'), f('a:4', 'activity', 'Kraków - Bieganie', 'running', 10000)])).toEqual([]);
    const items = [f('s5', 'session', 'Łatwe 8 km', 'running', 8000), f('a:5', 'activity', 'Kraków - Bieganie', 'running', 8100)];
    expect(groupsOf(items)).toHaveLength(1);
    expect(groupsOf(items, new Map([[pairKey('s5', 'a:5'), false]]))).toEqual([]);
    // parted from the activity, the workout stays one with its Garmin calendar entry, without the activity
    const three = [f('s8', 'session', 'Tempo', 'running'), f('p:8', 'planned', 'Tempo', 'running'), f('a:8', 'activity', 'Kraków - Tempo', 'running')];
    expect(groupsOf(three, new Map([[pairKey('s8', 'a:8'), false]])).map((x) => x.sort())).toEqual([['p:8', 's8']]);
  });
  it('joins what a person joined, and a workout with its own activity', () => {
    expect(groupsOf([f('s6', 'session', 'Rolowanie', 'other'), f('a:6', 'activity', 'Joga', 'yoga')], new Map([[pairKey('s6', 'a:6'), true]]))).toHaveLength(1);
    expect(groupsOf([f('s7', 'session', 'Długie', 'running', 18000, '2026-12-27', '77'), f('a:77', 'activity', 'Niedziela', 'running', 30000, '2026-12-27'), f('a:78', 'activity', 'Długie wybieganie', 'running', 18000, '2026-12-27')]).map((x) => x.sort())).toEqual([['a:77', 's7']]);
  });
});
