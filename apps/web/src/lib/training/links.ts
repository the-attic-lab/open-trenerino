/**
 * One workout, one card: a planned workout, the same workout on the Garmin calendar and the activity that did it
 * are found to be one by their day, title, sport and distance, and shown as one. Pure, so it is unit-tested.
 * Nothing is merged in the database: the links are worked out on reading, and a person's own choice (join, or
 * keep apart) is kept as an override.
 */

export interface Facts {
  /** A session id, "p:<event>" (Garmin calendar) or "a:<activity>". */
  id: string;
  kind: 'session' | 'planned' | 'activity';
  day: string;
  title: string;
  /** running, cycling, strength, ... or null when unknown. */
  family: string | null;
  distanceM: number | null;
  /** A session's activity, when the coach or the person linked it. */
  activityRef?: string | null;
}

/** "a|b" with the two ids in order: whether a person joined (true) or parted (false) them. */
export type Overrides = Map<string, boolean>;
export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

const STOP = new Set(['na', 'i', 'w', 'z', 'do', 'po', 'km', 'min', 'the', 'and', 'a', 'of', 'on', 'in', 'with', 'x']);
export function tokens(title: string): Set<string> {
  return new Set(
    title
      .toLocaleLowerCase('pl')
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w && !STOP.has(w) && (w.length > 1 || /\d/.test(w)))
  );
}

/** How much of the shorter title is in the other: 0..1. */
export function similarity(a: string, b: string): number {
  const x = tokens(a);
  const y = tokens(b);
  const n = Math.min(x.size, y.size);
  if (!n) return 0;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / n;
}

const RUN = /run|bieg/;
/** Sport families that can be the same workout (a run planned and a treadmill run done). */
export function sameFamily(a: string | null, b: string | null): boolean {
  if (!a || !b) return true;
  const f = (s: string) => (RUN.test(s) ? 'running' : s.includes('cycl') || s.includes('bik') ? 'cycling' : s.includes('swim') ? 'swimming' : s);
  return f(a) === f(b);
}

const near = (a: number | null, b: number | null) => !a || !b || Math.abs(a - b) / Math.max(a, b) <= 0.25;

/** How sure that two entries of one day are one workout: 0 = not, higher = surer. */
function score(x: Facts, y: Facts, alone: boolean): number {
  const s = similarity(x.title, y.title);
  const fam = sameFamily(x.family, y.family);
  if (s >= 0.75 && near(x.distanceM, y.distanceM)) return 2 + s;
  if (s >= 0.5 && (fam || s >= 0.6)) return 1 + s;
  // the only two of their kind that day, the same sport and a similar distance
  if (alone && fam && x.family && y.family && near(x.distanceM, y.distanceM)) return 0.5;
  return 0;
}

/** Groups of ids that are one workout (each with two or more ids). */
export function groupsOf(items: Facts[], overrides: Overrides = new Map()): string[][] {
  const parent = new Map(items.map((i) => [i.id, i.id]));
  const find = (a: string): string => (parent.get(a) === a ? a : find(parent.get(a)!));
  const join = (a: string, b: string) => parent.set(find(a), find(b));
  // two groups never become one where a person parted any two of their entries
  const parted = (a: string, b: string) => {
    const ga = items.filter((i) => find(i.id) === find(a)).map((i) => i.id);
    const gb = items.filter((i) => find(i.id) === find(b)).map((i) => i.id);
    return ga.some((x) => gb.some((y) => overrides.get(pairKey(x, y)) === false));
  };
  const byDay = new Map<string, Facts[]>();
  for (const i of items) byDay.set(i.day, [...(byDay.get(i.day) ?? []), i]);

  for (const day of byDay.values()) {
    const ofKind = (k: Facts['kind']) => day.filter((i) => i.kind === k);
    const pairs: [Facts['kind'], Facts['kind']][] = [
      ['session', 'activity'],
      ['session', 'planned'],
      ['planned', 'activity']
    ];
    for (const [ka, kb] of pairs) {
      // each entry pairs once with an entry of the other kind
      const taken = new Set<string>();
      const A = ofKind(ka);
      const B = ofKind(kb);
      // a session's own activity first
      for (const a of A)
        for (const b of B) if (a.activityRef && b.id === `a:${a.activityRef}` && overrides.get(pairKey(a.id, b.id)) !== false) (join(a.id, b.id), taken.add(`${ka}${a.id}`), taken.add(`${kb}${b.id}`));
      const cand: { a: Facts; b: Facts; s: number }[] = [];
      for (const a of A)
        for (const b of B) {
          const o = overrides.get(pairKey(a.id, b.id));
          if (o === false) continue;
          const alone = A.filter((x) => sameFamily(x.family, b.family)).length === 1 && B.filter((x) => sameFamily(x.family, a.family)).length === 1;
          const s = o === true ? 10 : score(a, b, alone);
          if (s > 0) cand.push({ a, b, s });
        }
      cand.sort((x, y) => y.s - x.s);
      for (const c of cand) {
        if (taken.has(`${ka}${c.a.id}`) || taken.has(`${kb}${c.b.id}`)) continue;
        // a planned workout already one with an activity through its session stays so
        if (ka === 'planned' && find(c.a.id) !== c.a.id && find(c.b.id) !== c.b.id) continue;
        if (parted(c.a.id, c.b.id)) continue;
        join(c.a.id, c.b.id);
        taken.add(`${ka}${c.a.id}`);
        taken.add(`${kb}${c.b.id}`);
      }
    }
  }
  const groups = new Map<string, string[]>();
  for (const i of items) groups.set(find(i.id), [...(groups.get(find(i.id)) ?? []), i.id]);
  return [...groups.values()].filter((g) => g.length > 1);
}
