/**
 * The first account of a new server: it becomes the administrator and closes sign-up. Others join by an invitation,
 * or here while an administrator keeps sign-up open (System settings). Checked on the server, page and action.
 */
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { tFor } from '#lib/i18n/index.ts';
import { signIn } from '#lib/server/auth-form.ts';
import { AuthError, createUser, signupOpen } from '#lib/server/session.ts';

export const load: PageServerLoad = async ({ locals }) => {
  if (locals.user) throw redirect(303, '/');
  if (!(await signupOpen())) throw redirect(303, '/signin');
  return {};
};

export const actions: Actions = {
  default: async ({ request, cookies, url, locals }) => {
    const t = tFor(locals.lang);
    if (!(await signupOpen())) return fail(403, { error: t('Sign-up is closed: ask for an invitation.') });
    const form = await request.formData();
    const values = { email: String(form.get('email') ?? ''), name: String(form.get('name') ?? '') };
    try {
      const user = await createUser({ ...values, password: String(form.get('password') ?? ''), language: locals.lang });
      await signIn(cookies, url, user.id, request.headers.get('user-agent'));
    } catch (e) {
      if (e instanceof AuthError) return fail(400, { ...values, error: t(e.message) });
      throw e;
    }
    throw redirect(303, '/');
  }
};
