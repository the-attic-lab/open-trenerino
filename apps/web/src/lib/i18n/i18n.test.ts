import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-ignore: a plain script
import { appKeys } from '../../../scripts/i18n-keys.mjs';
import { pickLanguage } from './languages';
import { makeT, type Messages } from './translate';

const pl: Messages = {
  Save: 'Zapisz',
  'Hello, {name}': 'Cześć, {name}',
  '{n} sets': { one: '{n} seria', few: '{n} serie', many: '{n} serii', other: '{n} serii' }
};

describe('translate', () => {
  it('looks up the English text and fills in placeholders', () => {
    const t = makeT('pl', pl);
    expect(t('Save')).toBe('Zapisz');
    expect(t('Hello, {name}', { name: 'Ola' })).toBe('Cześć, Ola');
    expect(t.locale).toBe('pl-PL');
  });
  it('falls back to the English text, never a raw key', () => {
    expect(makeT('pl', pl)('Not translated')).toBe('Not translated');
    expect(makeT('en', pl)('Save')).toBe('Save');
  });
  it('picks Polish plural forms by count', () => {
    const t = makeT('pl', pl);
    expect([1, 2, 5, 22, 25].map((n) => t.n(n, '{n} set', '{n} sets'))).toEqual(['1 seria', '2 serie', '5 serii', '22 serie', '25 serii']);
    expect(makeT('en').n(1, '{n} set', '{n} sets')).toBe('1 set');
    expect(makeT('en').n(3, '{n} set', '{n} sets')).toBe('3 sets');
  });
  it('searches the dictionaries in order', () => {
    expect(makeT('pl', { Save: 'Zachowaj' }, pl)('Save')).toBe('Zachowaj');
    expect(makeT('pl', {}, pl)('Save')).toBe('Zapisz');
  });
});

describe('language of a request', () => {
  it("takes the person's choice, then the browser's, then Accept-Language, then the server's default", () => {
    expect(pickLanguage('pl', 'en', 'en-GB')).toBe('pl');
    expect(pickLanguage(null, 'pl', 'en-GB')).toBe('pl');
    expect(pickLanguage(null, undefined, 'de-DE,pl;q=0.8')).toBe('pl');
    expect(pickLanguage(null, undefined, 'de-DE', 'pl')).toBe('pl');
    expect(pickLanguage(null, undefined, null)).toBe('en');
  });
});

/** Every text in t('...') has a Polish translation, so the app never mixes languages. */
describe('translations', () => {
  const keys = appKeys(path.resolve(__dirname, '..', '..'));
  it('pl.json covers every text of the app', () => {
    const messages = JSON.parse(readFileSync(path.join(__dirname, 'locales', 'pl.json'), 'utf8'));
    expect([...keys].filter((k) => !(k in messages))).toEqual([]);
  });
});
