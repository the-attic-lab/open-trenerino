import { describe, expect, it } from 'vitest';
import { mmss } from './timer';

describe('the workout timer', () => {
  it('shows minutes and seconds', () => {
    expect(mmss(90)).toBe('1:30');
    expect(mmss(5)).toBe('0:05');
    expect(mmss(0)).toBe('0:00');
  });
});
