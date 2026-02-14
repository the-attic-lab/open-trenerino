/** Languages of the app. English is the base: every text in the code is English and its own translation key. */
export interface LanguageInfo {
  /** ISO 639-1 code, also the name of the translation file. */
  code: string;
  /** The language's own name. */
  name: string;
  /** BCP 47 locale for dates and numbers. */
  locale: string;
}

export const BASE_LANG = 'en';

export const LANGUAGES: LanguageInfo[] = [
  { code: 'en', name: 'English', locale: 'en-GB' },
  { code: 'pl', name: 'Polski', locale: 'pl-PL' }
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

export const isLanguage = (code: unknown): code is string => typeof code === 'string' && BY_CODE.has(code);
export const languageInfo = (code: string): LanguageInfo => BY_CODE.get(code) ?? BY_CODE.get(BASE_LANG)!;
export const localeOf = (code: string): string => languageInfo(code).locale;

/** Remembers the language picked on the sign-in page, before there is an account to keep it in. */
export const LANG_COOKIE = 'otr_lang';

/**
 * The language of one request: the person's choice, else this browser's, else the first known language the
 * browser asks for (Accept-Language), else the server's default (LANGUAGE in .env), else English.
 */
export function pickLanguage(saved: string | null | undefined, cookie: string | undefined, accept: string | null, fallback?: string): string {
  if (isLanguage(saved)) return saved;
  if (isLanguage(cookie)) return cookie;
  for (const part of (accept ?? '').split(',')) {
    const code = part.trim().split(';')[0].split('-')[0].toLowerCase();
    if (isLanguage(code)) return code;
  }
  return isLanguage(fallback) ? fallback : BASE_LANG;
}
