import { describe, expect, it } from 'vitest';
// @ts-ignore: a plain script
import { mapRow, parseArgs, TABLES } from './import-assistant.mjs';

describe('import from the earlier Assistant', () => {
  it('reads the profile map and the dry run', () => {
    expect(parseArgs(['--map', 'ola=ola@example.org', '--dry-run'])).toEqual({ map: { ola: 'ola@example.org' }, dry: true });
    expect(() => parseArgs(['--map', 'ola'])).toThrow();
  });
  it('gives a row to the account and keeps only the columns the table has', () => {
    const row = mapRow('training.plans', { id: 'p1', profile_id: 'ola', name: 'Plan', removed_column: 1 }, 'u1', new Set(['id', 'user_id', 'name']));
    expect(row).toEqual({ id: 'p1', user_id: 'u1', name: 'Plan' });
  });
  it('turns the bytes of a photo back from base64', () => {
    const row = mapRow('training.photos', { user_id: 'ola', source_id: 'Squat', frame: 0, bytes: Buffer.from('RIFF').toString('base64') }, 'u1', new Set(['user_id', 'source_id', 'frame', 'bytes']));
    expect(Buffer.isBuffer(row.bytes) && row.bytes.toString()).toBe('RIFF');
  });
  it('adds plans before the workouts that point at them', () => {
    expect(TABLES.indexOf('training.plans')).toBeLessThan(TABLES.indexOf('training.sessions'));
  });
});
