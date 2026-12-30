import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { tFor } from '#lib/i18n/index.ts';
import { accountAttempts, attempts, signIn } from '#lib/server/auth-form.ts';
import { safeNext } from '#lib/server/safe-next.ts';
import { checkPassword, countUsers, signupOpen } from '#lib/server/session.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (locals.user) throw redirect(303, safeNext(url.searchParams.get('next')));
  // A new server: the first account becomes the administrator.
  if ((await countUsers()) === 0) throw redirect(303, '/signup');
  return { signup: await signupOpen() };
};

export const actions: Actions = {
  default: async ({ request, cookies, url, getClientAddress, locals }) => {
    const t = tFor(locals.lang);
    const ip = getClientAddress();
    if (!attempts.attempt(ip)) return fail(429, { error: t('Too many attempts. Try again in 15 minutes.') });
    const form = await request.formData();
    const email = String(form.get('email') ?? '');
    if (!accountAttempts.attempt(email.trim().toLowerCase())) return fail(429, { email, error: t('Too many attempts. Try again in 15 minutes.') });
    const user = await checkPassword(email, String(form.get('password') ?? ''));
    if (!user) return fail(401, { email, error: t('Wrong e-mail or password.') });
    attempts.reset(ip);
    accountAttempts.reset(email.trim().toLowerCase());
    await signIn(cookies, url, user.id, request.headers.get('user-agent'));
    throw redirect(303, safeNext(url.searchParams.get('next')));
  }
};
