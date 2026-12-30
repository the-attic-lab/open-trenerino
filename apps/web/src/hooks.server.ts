import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { randomBytes } from 'node:crypto';
import { migrate, pendingMigrations } from '#lib/server/migrate.ts';
import { backup, scheduleBackups } from '#lib/server/backups.ts';
import { scheduleEfforts } from '#lib/health/efforts.server.ts';
import { LANG_COOKIE, pickLanguage } from '#lib/i18n/languages.ts';
import { SESSION_COOKIE, SESSION_DAYS, sessionUser } from '#lib/server/session.ts';
import { dbStarting, whileStarting } from '#lib/server/db.ts';
import { redirectOk } from '#lib/mcp/oauth.server.ts';
import { tFor } from '#lib/i18n/index.ts';
import { CORS_HEADERS, isCorsPath, isMcpPath } from '#lib/mcp/paths.js';

/** The database is copied and brought up to date before the first request; then a copy every day. */
export const init: ServerInit = async () => {
  if (process.env.SKIP_MIGRATIONS === '1') return;
  if ((await pendingMigrations()).length) await backup('update').catch((e) => console.error(`[backup] before the update: ${e.message}`));
  await migrate();
  scheduleBackups();
  // the records of the runs, in the background after a sync or an import
  scheduleEfforts();
};

/** Pages anybody may open: signing in and up, an invitation, and the health check. */
const PUBLIC = [/^\/signin$/, /^\/signup$/, /^\/invite\/[A-Za-z0-9_-]+$/, /^\/healthz$/];

export const handle: Handle = async ({ event, resolve }) => {
  const path = event.url.pathname;
  // The MCP server and its OAuth endpoints: their own bearer tokens, never the session.
  if (isMcpPath(path)) {
    const cors = isCorsPath(path);
    if (cors && event.request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
    event.locals.user = null;
    event.locals.lang = 'en';
    const response = await resolve(event);
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'no-referrer');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    if (cors) for (const [k, v] of Object.entries(CORS_HEADERS)) response.headers.set(k, v);
    return response;
  }

  const sid = event.cookies.get(SESSION_COOKIE);
  let session: Awaited<ReturnType<typeof sessionUser>>;
  try {
    session = path === '/healthz' ? null : await whileStarting(() => sessionUser(sid));
  } catch (e) {
    if (!dbStarting(e)) throw e;
    // Postgres is still starting (after a restart of the NAS, an update): say so instead of an error page.
    const lang = pickLanguage(null, event.cookies.get(LANG_COOKIE), event.request.headers.get('accept-language'), process.env.LANGUAGE);
    return new Response(tFor(lang)('The database is starting. Try again in a moment.'), {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '10' }
    });
  }
  event.locals.user = session?.user ?? null;
  if (session?.renewed && sid)
    event.cookies.set(SESSION_COOKIE, sid, { path: '/', httpOnly: true, sameSite: 'lax', secure: event.url.protocol === 'https:', maxAge: SESSION_DAYS * 24 * 3600 });
  event.locals.lang = pickLanguage(session?.user.language, event.cookies.get(LANG_COOKIE), event.request.headers.get('accept-language'), process.env.LANGUAGE);

  if (!event.locals.user && !PUBLIC.some((re) => re.test(path))) {
    const next = path + event.url.search;
    throw redirect(303, path === '/' ? '/signin' : `/signin?next=${encodeURIComponent(next)}`);
  }

  const response = await resolve(event, {
    transformPageChunk: ({ html }) => html.replace('<html lang="en">', `<html lang="${event.locals.lang}">`)
  });
  response.headers.set('X-Content-Type-Options', 'nosniff');
  if (path === '/oauth/authorize') allowRedirectForm(response, event.url.searchParams.get('redirect_uri'));
  if (!response.headers.has('Referrer-Policy')) response.headers.set('Referrer-Policy', 'same-origin');
  if (!response.headers.has('X-Frame-Options')) response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
};

/**
 * Allow and Deny on the authorize page post to this app, which answers with a redirect to the AI app
 * (https://claude.ai/api/mcp/auth_callback). Browsers check form-action against that redirect too, so on this page
 * only, form-action also names the origin of the return address, when it is one an AI app may use.
 */
export function allowRedirectForm(response: Response, redirectUri: string | null): void {
  const csp = response.headers.get('content-security-policy');
  if (!csp || !redirectOk(redirectUri)) return;
  const origin = new URL(redirectUri).origin;
  response.headers.set('content-security-policy', csp.replace(/form-action ([^;]*)/, (_m, v: string) => `form-action ${v.trim()} ${origin}`));
}

/** An unexpected error: one line in the log with a short code, the same code on the error page. */
export const handleError: HandleServerError = ({ kind, error: e, event }) => {
  // error(...) thrown on purpose and SvelteKit's own (404, ...) keep their message.
  if (kind !== 'unknown') return;
  if (dbStarting(e)) {
    console.error(`[error] ${new Date().toISOString()} ${event.request.method} ${event.url.pathname}: the database is starting (${(e as Error).message})`);
    return { message: tFor(event.locals.lang ?? 'en')('The database is starting. Try again in a moment.') };
  }
  const id = randomBytes(4).toString('hex');
  const err = e instanceof Error ? e : new Error(String(e));
  console.error(`[error] ${new Date().toISOString()} ${id} ${event.request.method} ${event.url.pathname}: ${err.message}\n${err.stack ?? ''}`);
  return { message: 'Something went wrong', id };
};
