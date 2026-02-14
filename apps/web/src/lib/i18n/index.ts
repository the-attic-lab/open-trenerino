/**
 * The app's languages: English in the code, Polish from locales/pl.json (gettext style: the English text is
 * the key).
 *
 *   const t = useT();          // in a component, during init
 *   tFor(lang)('Save')         // anywhere else, e.g. in a form action with event.locals.lang
 */
import { getContext, setContext } from 'svelte';
import { BASE_LANG, localeOf } from './languages';
import { makeT, type Messages, type Translate } from './translate';

export * from './languages';
export { makeT, interpolate, type Messages, type Params, type PluralForms, type Translate } from './translate';

const files = import.meta.glob<Messages>('./locales/*.json', { eager: true, import: 'default' });
export const MESSAGES: Record<string, Messages> = Object.fromEntries(
  Object.entries(files).map(([file, messages]) => [file.replace(/^.*\/(\w+)\.json$/, '$1'), messages])
);

const cache = new Map<string, Translate>();

export function tFor(lang: string): Translate {
  let t = cache.get(lang);
  if (!t) cache.set(lang, (t = makeT(lang, MESSAGES[lang])));
  return t;
}

const LANG_KEY = Symbol('lang');

/** Root layout: the language of the page (layout data, so it changes with it). */
export function provideLanguage(get: () => string): void {
  setContext(LANG_KEY, get);
}

/** The translate function for the component being initialised. */
export function useT(): Translate {
  const getLang = getContext<(() => string) | undefined>(LANG_KEY) ?? (() => BASE_LANG);
  const current = () => tFor(getLang());
  const t = ((text: string, params?: Parameters<Translate>[1]) => current()(text, params)) as Translate;
  t.n = (count, one, other, params) => current().n(count, one, other, params);
  Object.defineProperty(t, 'lang', { get: () => getLang() });
  Object.defineProperty(t, 'locale', { get: () => localeOf(getLang()) });
  return t;
}
