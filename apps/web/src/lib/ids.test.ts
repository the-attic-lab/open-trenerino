import { describe, expect, it } from 'vitest';
import { FIELD_NAME_RE, inputPattern } from './ids.js';

describe('ids', () => {
  it('tool and field names', () => {
    for (const ok of ['overview', 'log_session', 'a1']) expect(FIELD_NAME_RE.test(ok)).toBe(true);
    for (const bad of ['1a', 'A', 'a-b', 'a'.repeat(41)]) expect(FIELD_NAME_RE.test(bad)).toBe(false);
  });
  it('gives a pattern the browser accepts with the v flag', () => {
    const p = inputPattern(/^[a-z][a-z0-9-]{0,31}$/);
    expect(p).toBe('[a-z][a-z0-9\\-]{0,31}');
    expect(() => new RegExp(`^(?:${p})$`, 'v')).not.toThrow();
  });
});
