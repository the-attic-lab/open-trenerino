/** The request context of training and health (lib/kit): whose data, the language, one transaction per call. */
import type { RequestEvent } from '@sveltejs/kit';
import { error } from '@sveltejs/kit';
import type { ExtActions, ExtHandler, ExtLoad, ExtensionContext } from '#lib/kit/index.ts';
import { tFor } from '#lib/i18n/index.ts';
import { db } from './db';
import { userSetting } from './session';

export function contextFor(userId: string, lang: string): ExtensionContext {
  return {
    userId,
    lang,
    t: tFor(lang),
    db: (fn) => db().begin((tx) => fn(tx as never)) as never,
    kv: {
      get: (key) => userSetting.get(userId, key),
      set: (key, value) => userSetting.set(userId, key, value)
    }
  };
}

function ctxOf(event: Pick<RequestEvent, 'locals'>): ExtensionContext {
  const user = event.locals.user;
  if (!user) throw error(401, 'Sign in first');
  return contextFor(user.id, event.locals.lang);
}

/** `export const load = withCtx(async (event, ctx) => ...)` in a +page.server.ts. */
export const withCtx =
  <T>(fn: ExtLoad<T>) =>
  (event: Parameters<ExtLoad<T>>[0]) =>
    fn(event, ctxOf(event));

/** `export const actions = actionsWithCtx({ save: async (event, ctx) => ... })`. */
export function actionsWithCtx<A extends ExtActions>(actions: A): { [K in keyof A]: (event: RequestEvent) => ReturnType<A[K]> } {
  return Object.fromEntries(Object.entries(actions).map(([k, fn]) => [k, (event: RequestEvent) => fn(event, ctxOf(event))])) as never;
}

/** `export const GET = handlerWithCtx(async (event, ctx) => ...)` in a +server.ts. */
export const handlerWithCtx =
  (fn: ExtHandler) =>
  (event: RequestEvent) =>
    fn(event, ctxOf(event));
