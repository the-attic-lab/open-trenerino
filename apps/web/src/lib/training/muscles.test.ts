import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MUSCLES } from './library';
import { MUSCLE_INFO } from './muscles';

describe('muscle descriptions', () => {
  it('describe every muscle of the map, in Polish too', () => {
    const pl = JSON.parse(readFileSync(path.join(__dirname, '../i18n/locales/pl.json'), 'utf8'));
    for (const m of Object.keys(MUSCLES) as (keyof typeof MUSCLES)[]) {
      const i = MUSCLE_INFO[m];
      expect(i.where && i.does).toBeTruthy();
      for (const text of [MUSCLES[m], i.where, i.does, ...(i.note ? [i.note] : [])]) expect(pl[text], text).toBeTruthy();
    }
  });
});
